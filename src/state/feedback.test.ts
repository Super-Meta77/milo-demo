import { beforeEach, describe, expect, it } from 'vitest';
import { CATEGORIES } from '../data/categories';
import { DEMO_STAFF } from '../data/demo';
import { allergenMap } from '../domain/allergens';
import { createLabel } from '../domain/labels';
import { fromWall } from '../domain/time';
import type { Category, KitchenSettings, Product } from '../domain/types';
import { checkedToday, expiringGroups, riskFrom } from '../ui/labelGroups';
import { DEFAULT_SETTINGS, useApp } from './appStore';

const TZ = 'Europe/London';
const london = (d: number, h: number) => fromWall({ year: 2026, month: 11, day: d, hour: h, minute: 0, second: 0 }, TZ);
const settings: KitchenSettings = { ...DEFAULT_SETTINGS, kitchenName: 'Test', timeZone: TZ };
const [manager, cook] = [DEMO_STAFF.find((s) => s.role === 'manager')!, DEMO_STAFF.find((s) => s.role === 'kitchen')!];

const hummus: Product = {
  id: 'p-hummus',
  department: 'kitchen',
  name: 'Hummus',
  categoryId: 'sauces',
  emoji: '🫘',
  shelfLife: { chilled: { amount: 24, unit: 'hours' } },
  defaultStorage: 'chilled',
  allergens: allergenMap(['sesame']),
  aliases: [],
};

const label = (preppedAt: number) =>
  createLabel({ product: hummus, storage: 'chilled', preppedAt, staff: cook, settings, quantity: 2, takenIds: new Set() });

const salads: Category = { id: 'c-salads', department: 'kitchen', emoji: '🥗', color: '#6DBF4B', names: { en: 'Salads', tr: 'Salatalar' } };

beforeEach(() => {
  useApp.setState({ categories: CATEGORIES, products: [hummus], staff: DEMO_STAFF, labels: [], audit: [], settings });
});

describe('categories a manager adds', () => {
  it('adds a new category to its workspace, after the built-in ones', () => {
    useApp.getState().saveCategory(salads);
    const kitchen = useApp.getState().categories.filter((c) => c.department === 'kitchen');
    expect(kitchen.at(-1)).toEqual(salads);
    expect(useApp.getState().audit[0].key).toBe('audit.catAdded');
  });

  it('renames in place without adding a second one', () => {
    useApp.getState().saveCategory(salads);
    useApp.getState().saveCategory({ ...salads, names: { en: 'Salad bar', tr: 'Salata barı' } });
    const found = useApp.getState().categories.filter((c) => c.id === salads.id);
    expect(found).toHaveLength(1);
    expect(found[0].names.en).toBe('Salad bar');
  });

  it('deletes an empty category, but not one that products still use', () => {
    useApp.getState().saveCategory(salads);
    expect(useApp.getState().deleteCategory('sauces')).toBe(false);
    expect(useApp.getState().categories.some((c) => c.id === 'sauces')).toBe(true);
    expect(useApp.getState().deleteCategory(salads.id)).toBe(true);
    expect(useApp.getState().categories.some((c) => c.id === salads.id)).toBe(false);
  });

  it('never deletes the last category of a workspace', () => {
    useApp.setState({ categories: [salads, ...CATEGORIES.filter((c) => c.department === 'bar')], products: [] });
    expect(useApp.getState().deleteCategory(salads.id)).toBe(false);
  });
});

describe('expired labels: checked off', () => {
  const now = london(26, 12);
  const old = label(london(25, 9)); // use-by 26 Nov 09:00: passed

  it('leaves the alert list and the risk once checked, and comes back on undo', () => {
    useApp.setState({ labels: [old] });
    const before = expiringGroups(useApp.getState().labels, now, TZ);
    expect(before.expired.map((l) => l.id)).toEqual([old.id]);
    expect(riskFrom(before).level).toBe('high');

    useApp.getState().resolveLabel(old.id, manager);
    const after = useApp.getState().labels;
    expect(after[0].resolved).toMatchObject({ staffId: manager.id, staffInitials: manager.initials });
    expect(expiringGroups(after, now, TZ).expired).toHaveLength(0);
    expect(riskFrom(expiringGroups(after, now, TZ)).level).toBe('low');
    expect(useApp.getState().audit[0]).toMatchObject({ key: 'audit.resolved', vars: { name: 'Hummus', who: manager.name } });

    useApp.getState().unresolveLabel(old.id);
    expect(useApp.getState().labels[0].resolved).toBeUndefined();
    expect(expiringGroups(useApp.getState().labels, now, TZ).expired).toHaveLength(1);
  });

  it('keeps a record of what was checked off today', () => {
    useApp.setState({ labels: [old] });
    useApp.getState().resolveLabel(old.id, cook);
    const at = useApp.getState().labels[0].resolved!.at;
    expect(checkedToday(useApp.getState().labels, at, TZ).map((l) => l.id)).toEqual([old.id]);
    // Gone from the list the next day.
    expect(checkedToday(useApp.getState().labels, at + 86_400_000, TZ)).toHaveLength(0);
  });

  it('checks a label off only once', () => {
    useApp.setState({ labels: [old] });
    useApp.getState().resolveLabel(old.id, cook);
    const first = useApp.getState().labels[0].resolved;
    useApp.getState().resolveLabel(old.id, manager);
    expect(useApp.getState().labels[0].resolved).toEqual(first);
  });
});

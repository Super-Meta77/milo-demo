import { beforeEach, describe, expect, it } from 'vitest';
import { CATEGORIES } from '../data/categories';
import { DEMO_STAFF, demoHistory } from '../data/demo';
import { DEMO_PACKS, PACK_BY_ID } from '../data/packs';
import { DEFAULT_SETTINGS, useApp } from '../state/appStore';
import { venueSnapshot, type SupportFacts } from '../support/context';
import { matchTopic } from '../support/helpBook';
import { expiringGroups } from '../ui/labelGroups';
import { allergenMap } from './allergens';
import { createLabel } from './labels';
import { openedAtFor, openPacks, timeLeft } from './openPacks';
import { fromWall } from './time';
import type { KitchenSettings, LabelRecord, Product } from './types';

const TZ = 'Europe/London';
const london = (month: number, d: number, h: number, minute = 0) => fromWall({ year: 2026, month, day: d, hour: h, minute, second: 0 }, TZ);
const settings: KitchenSettings = { ...DEFAULT_SETTINGS, kitchenName: 'Test', timeZone: TZ };
const cook = DEMO_STAFF.find((s) => s.role === 'kitchen')!;

const rice: Product = {
  id: 'dry-rice',
  department: 'kitchen',
  name: 'Basmati rice',
  categoryId: 'dry',
  emoji: '🍚',
  shelfLife: { opened: { amount: 6, unit: 'months' } },
  defaultStorage: 'opened',
  dateKind: 'bestBefore',
  openedKeep: 'ambient',
  allergens: allergenMap([]),
  aliases: [],
};
const milk: Product = { ...rice, id: 'milk', name: 'Whole milk', categoryId: 'dairy', shelfLife: { opened: { amount: 3, unit: 'days' } }, dateKind: 'useBy', openedKeep: 'chilled' };
const hummus: Product = { ...rice, id: 'hummus', name: 'Hummus', categoryId: 'sauces', shelfLife: { chilled: { amount: 3, unit: 'days' } }, defaultStorage: 'chilled' };

const opened = (product: Product, at: number, extra: Partial<LabelRecord> = {}): LabelRecord => ({
  ...createLabel({ product, storage: product.defaultStorage, preppedAt: at, staff: cook, settings, quantity: 1, takenIds: new Set() }),
  ...extra,
});

describe('when a pack was opened', () => {
  const now = london(12, 4, 10);

  it('counts the date from an earlier opening time', () => {
    const today = opened(milk, openedAtFor(null, now));
    const yesterday = opened(milk, openedAtFor(london(12, 3, 18), now));
    expect(yesterday.preppedAt).toBe(london(12, 3, 18));
    expect(yesterday.useBy).toBeLessThan(today.useBy);
    expect(yesterday.useBy).toBe(london(12, 6, 18));
  });

  it('never takes a time later than now: that would stretch the date', () => {
    expect(openedAtFor(now + 3 * 86_400_000, now)).toBe(now);
    expect(openedAtFor(Number.NaN, now)).toBe(now);
    expect(openedAtFor(undefined, now)).toBe(now);
  });
});

describe('open packs', () => {
  const now = london(12, 4, 10);
  const riceOld = opened(rice, london(9, 1, 9)); // best before 1 Mar: ~3 months left
  const riceNearlyDone = opened(rice, london(6, 15, 9)); // best before 15 Dec: 85% used
  const milkToday = opened(milk, london(12, 1, 15)); // use by 4 Dec 15:00
  const milkGone = opened(milk, london(11, 30, 8)); // use by 3 Dec 08:00: passed yesterday
  const milkLongGone = opened(milk, london(11, 1, 8)); // passed a month ago
  const prepped = opened(hummus, london(12, 4, 8));

  it('lists only opened packs, soonest date first, with how far through they are', () => {
    const list = openPacks([riceOld, prepped, milkToday, riceNearlyDone, milkGone, milkLongGone], now, TZ);
    expect(list.map((p) => p.label.id)).toEqual([milkGone.id, milkToday.id, riceNearlyDone.id, riceOld.id]);
    expect(list.map((p) => p.state)).toEqual(['expired', 'soon', 'soon', 'ok']);
    expect(list[2].used).toBeGreaterThan(0.8);
    expect(list[3].openedAt).toBe(riceOld.preppedAt);
  });

  it('leaves out packs that are finished, checked off or never printed', () => {
    const by = { at: now, staffId: cook.id, staffInitials: cook.initials };
    const list = openPacks(
      [opened(rice, london(12, 1, 9), { finished: by }), opened(milk, london(11, 30, 8), { resolved: by }), opened(rice, london(12, 2, 9), { status: 'failed' })],
      now,
      TZ,
    );
    expect(list).toEqual([]);
  });

  it('says how long is left in the unit that reads best', () => {
    expect(timeLeft(milkToday.useBy, now, TZ)).toEqual({ n: 5, unit: 'hours' });
    expect(timeLeft(london(12, 9, 10), now, TZ)).toEqual({ n: 5, unit: 'days' });
    expect(timeLeft(london(12, 31, 10), now, TZ)).toEqual({ n: 4, unit: 'weeks' });
    expect(timeLeft(riceOld.useBy, now, TZ)).toEqual({ n: 3, unit: 'months' });
  });
});

describe('finishing a pack', () => {
  const now = london(12, 4, 10);
  const pack = opened(milk, london(12, 1, 15));

  beforeEach(() => {
    useApp.setState({ categories: CATEGORIES, staff: DEMO_STAFF, labels: [pack], audit: [], settings });
  });

  it('takes it off the open packs and the expiry alerts, and Undo puts it back', () => {
    expect(expiringGroups(useApp.getState().labels, now, TZ).today).toHaveLength(1);
    useApp.getState().finishLabel(pack.id, cook);
    const after = useApp.getState().labels;
    expect(after[0].finished).toMatchObject({ staffId: cook.id, staffInitials: cook.initials });
    expect(openPacks(after, now, TZ)).toHaveLength(0);
    expect(expiringGroups(after, now, TZ).today).toHaveLength(0);
    expect(useApp.getState().audit[0]).toMatchObject({ key: 'audit.finished', vars: { name: 'Whole milk', who: cook.name } });

    useApp.getState().unfinishLabel(pack.id);
    expect(useApp.getState().labels[0].finished).toBeUndefined();
    expect(openPacks(useApp.getState().labels, now, TZ)).toHaveLength(1);
    expect(useApp.getState().audit[0].key).toBe('audit.unfinished');
  });

  it('finishes a pack only once', () => {
    useApp.getState().finishLabel(pack.id, cook);
    const first = useApp.getState().labels[0].finished;
    useApp.getState().finishLabel(pack.id, DEMO_STAFF[0]);
    expect(useApp.getState().labels[0].finished).toEqual(first);
  });
});

describe('the demo dry store', () => {
  const products = DEMO_PACKS.flatMap((id) => PACK_BY_ID[id].products);

  it('has rice, pasta, spices and oils, each with a shelf life once opened', () => {
    const dry = products.filter((p) => p.categoryId === 'dry');
    for (const name of ['Basmati rice', 'Dried pasta', 'Ground cumin', 'Sumac', 'Olive oil', 'Sunflower oil']) {
      const p = dry.find((x) => x.name === name);
      expect(p?.shelfLife.opened, name).toBeTruthy();
    }
  });

  it('starts with packs open, some running out', () => {
    const labels = demoHistory(products, DEMO_STAFF, settings);
    const list = openPacks(labels.filter((l) => l.department === 'kitchen'), Date.now(), TZ);
    expect(list.length).toBeGreaterThanOrEqual(8);
    expect(list.some((p) => p.state === 'soon')).toBe(true);
    expect(list.some((p) => p.label.categoryId === 'dry')).toBe(true);
  });
});

describe('help for the dry store', () => {
  it.each([
    ['When did we open the olive oil?', 'en'],
    ['How do I track opened packs?', 'en'],
    ['Pirinci ne zaman açtık?', 'tr'],
  ] as const)('finds the opened packs topic for “%s”', (q, lang) => {
    expect(matchTopic(q, lang)?.id).toBe('opened');
  });

  it('still sends “out of labels” to the printer topic', () => {
    expect(matchTopic('Etiket bitti', 'tr')?.id).toBe('printer-faults');
    expect(matchTopic('Yazıcı kurulumu', 'tr')?.id).not.toBe('opened');
  });

  it('tells the assistant what’s open and when it was opened', () => {
    const now = london(12, 4, 10);
    const facts: SupportFacts = {
      settings,
      workspace: 'kitchen',
      me: cook,
      categories: CATEGORIES.filter((c) => c.department === 'kitchen'),
      products: [rice],
      labels: [opened(rice, london(11, 20, 9))],
      printer: { kind: null, model: '', conn: 'disconnected', condition: 'ready', waiting: 0, failed: 0 },
      counts: { expired: 0, today: 0, tomorrow: 0, printedToday: 0, checkedToday: 0 },
      demo: false,
      now,
    };
    const s = venueSnapshot(facts);
    expect(s).toContain('Open packs (Kitchen): 1');
    expect(s).toMatch(/Basmati rice · opened 20 Nov by \w+ · best before 20 May \(\d+ months left\)/);
  });
});

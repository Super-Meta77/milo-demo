import { describe, expect, it } from 'vitest';
import { DEMO_STAFF } from '../data/demo';
import { DEFAULT_SETTINGS } from '../state/appStore';
import { allergenMap } from './allergens';
import { createLabel, lastPrinted } from './labels';
import type { LabelRecord, Product } from './types';

const cook = DEMO_STAFF.find((s) => s.role === 'kitchen')!;
const settings = { ...DEFAULT_SETTINGS, kitchenName: 'Test', timeZone: 'Europe/London' };
const hummus: Product = {
  id: 'hummus',
  department: 'kitchen',
  name: 'Hummus',
  categoryId: 'sauces',
  emoji: '🫘',
  shelfLife: { chilled: { amount: 3, unit: 'days' } },
  defaultStorage: 'chilled',
  dateKind: 'useBy',
  allergens: allergenMap(['sesame']),
  aliases: [],
};
const label = (extra: Partial<LabelRecord>): LabelRecord => ({
  ...createLabel({ product: hummus, storage: 'chilled', preppedAt: 1_000, staff: cook, settings, quantity: 1, takenIds: new Set() }),
  status: 'printed',
  ...extra,
});

describe('the last label on the Printer screen', () => {
  it('is the newest printed label in this workspace', () => {
    const older = label({ id: 'A', createdAt: 1_000 });
    const newer = label({ id: 'B', createdAt: 5_000 });
    expect(lastPrinted([older, newer], 'kitchen')).toEqual({ label: newer, at: 5_000 });
  });

  it('counts a reprint as printing', () => {
    const reprinted = label({ id: 'A', createdAt: 1_000, reprints: [{ at: 9_000, copies: 1, staffInitials: 'AK' }] });
    const newer = label({ id: 'B', createdAt: 5_000 });
    expect(lastPrinted([reprinted, newer], 'kitchen')?.label.id).toBe('A');
  });

  it("skips the other workspace and labels that didn't print", () => {
    const bar = label({ id: 'A', createdAt: 9_000, department: 'bar' });
    const failed = label({ id: 'B', createdAt: 8_000, status: 'failed' });
    const printed = label({ id: 'C', createdAt: 1_000 });
    expect(lastPrinted([bar, failed, printed], 'kitchen')?.label.id).toBe('C');
    expect(lastPrinted([failed], 'kitchen')).toBeNull();
  });
});

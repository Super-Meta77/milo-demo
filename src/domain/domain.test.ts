import { describe, expect, it } from 'vitest';
import { allergenMap, allergensComplete } from './allergens';
import { clock, dayDateTime } from './format';
import { createLabel, labelView, shortId } from './labels';
import { computeUseBy, useByState } from './shelfLife';
import { addCalendarDays, fromWall, toWall } from './time';
import type { KitchenSettings, Product, Staff } from './types';
import { parseVoiceCommand } from './voice';

const TZ = 'Europe/London';
const london = (y: number, m: number, d: number, h: number, mi = 0) =>
  fromWall({ year: y, month: m, day: d, hour: h, minute: mi, second: 0 }, TZ);

describe('kitchen time', () => {
  it('round-trips wall time in summer and winter', () => {
    const summer = london(2026, 7, 1, 9, 15);
    expect(new Date(summer).toISOString()).toBe('2026-07-01T08:15:00.000Z');
    const winter = london(2026, 12, 2, 9, 15);
    expect(new Date(winter).toISOString()).toBe('2026-12-02T09:15:00.000Z');
    expect(toWall(winter, TZ)).toMatchObject({ hour: 9, minute: 15 });
  });

  it('keeps the clock time across the March clock change', () => {
    // Clocks go forward on Sunday 29 March 2026.
    const prep = london(2026, 3, 28, 9, 15);
    const useBy = addCalendarDays(prep, 2, TZ);
    expect(clock(useBy, TZ)).toBe('09:15');
    expect(useBy - prep).toBe(47 * 3_600_000);
  });

  it('keeps the clock time across the October clock change', () => {
    // Clocks go back on Sunday 25 October 2026.
    const prep = london(2026, 10, 24, 9, 15);
    const useBy = addCalendarDays(prep, 2, TZ);
    expect(clock(useBy, TZ)).toBe('09:15');
    expect(useBy - prep).toBe(49 * 3_600_000);
  });

  it('picks the earlier instant in the repeated hour, and skips the missing one', () => {
    const repeated = london(2026, 10, 25, 1, 30);
    expect(new Date(repeated).toISOString()).toBe('2026-10-25T00:30:00.000Z');
    const missing = london(2026, 3, 29, 1, 30);
    expect(clock(missing, TZ)).toBe('02:30');
  });

  it('formats in English and Turkish', () => {
    const t = london(2026, 11, 25, 9, 15);
    expect(dayDateTime(t, 'en', TZ)).toBe('Wed 25 Nov 09:15');
    expect(dayDateTime(t, 'tr', TZ)).toBe('Çar 25 Kas 09:15');
  });
});

describe('use-by dates', () => {
  const prep = london(2026, 11, 25, 9, 15);

  it('adds calendar days for day-based shelf lives', () => {
    const u = computeUseBy(prep, { amount: 2, unit: 'days' }, 'exact', TZ);
    expect(dayDateTime(u, 'en', TZ)).toBe('Fri 27 Nov 09:15');
  });

  it('adds exact hours for hour-based shelf lives', () => {
    const u = computeUseBy(prep, { amount: 24, unit: 'hours' }, 'exact', TZ);
    expect(dayDateTime(u, 'en', TZ)).toBe('Thu 26 Nov 09:15');
  });

  it('rounds to the end of the day when the kitchen uses that rule', () => {
    const u = computeUseBy(prep, { amount: 2, unit: 'days' }, 'endOfDay', TZ);
    expect(dayDateTime(u, 'en', TZ)).toBe('Fri 27 Nov 23:59');
  });

  it('classifies use-by dates for the Today list', () => {
    const now = london(2026, 11, 27, 8, 0);
    expect(useByState(london(2026, 11, 27, 7, 0), now, TZ)).toBe('expired');
    expect(useByState(london(2026, 11, 27, 9, 15), now, TZ)).toBe('today');
    expect(useByState(london(2026, 11, 28, 9, 15), now, TZ)).toBe('tomorrow');
    expect(useByState(london(2026, 11, 30, 9, 15), now, TZ)).toBe('later');
  });
});

const settings: KitchenSettings = {
  kitchenName: 'Test',
  lang: 'en',
  labelSize: '40x30',
  showAllergens: true,
  useByRule: 'exact',
  timeZone: TZ,
  managerPin: '1234',
};
const staff: Staff = { id: 's1', name: 'Ayşe Kaya', initials: 'AK', color: '#000' };
const salad: Product = {
  id: 'p1',
  name: 'Chicken salad',
  categoryId: 'veg',
  emoji: '🥗',
  shelfLife: { chilled: { amount: 2, unit: 'days' } },
  defaultStorage: 'chilled',
  allergens: allergenMap(['celery', 'eggs', 'mustard']),
  aliases: ['chix salad'],
};

describe('labels', () => {
  it('creates a label snapshot with the right dates and allergens', () => {
    const l = createLabel({
      product: salad,
      storage: 'chilled',
      preppedAt: london(2026, 11, 25, 9, 15) + 42_000,
      staff,
      settings,
      quantity: 2,
      takenIds: new Set(),
    });
    const v = labelView(l, 'en', TZ);
    expect(v.title).toBe('CHICKEN SALAD');
    expect(v.prepValue).toBe('WED 25 NOV 09:15');
    expect(v.useByDay).toBe('FRI');
    expect(v.useByDate).toBe('27 NOV 09:15');
    expect(v.allergens?.value).toBe('CELERY · EGGS · MUSTARD');
    expect(v.staff).toBe('BY AK');
    expect(l.quantity).toBe(2);
  });

  it('marks reprints but never changes the use-by', () => {
    const l = createLabel({ product: salad, storage: 'chilled', preppedAt: london(2026, 11, 25, 9, 15), staff, settings, quantity: 1, takenIds: new Set() });
    const original = labelView(l, 'en', TZ);
    const reprint = labelView(l, 'en', TZ, { reprint: true });
    expect(reprint.reprint).toBe('REPRINT');
    expect(reprint.useByDate).toBe(original.useByDate);
  });

  it('refuses a storage type the product has no shelf life for', () => {
    expect(() =>
      createLabel({ product: salad, storage: 'frozen', preppedAt: Date.now(), staff, settings, quantity: 1, takenIds: new Set() }),
    ).toThrow();
  });

  it('uses Turkish capitals on Turkish labels', () => {
    const l = createLabel({ product: { ...salad, names: { tr: 'Tavuk salatası' } }, storage: 'chilled', preppedAt: london(2026, 11, 25, 9, 15), staff, settings, quantity: 1, takenIds: new Set() });
    const v = labelView(l, 'tr', TZ);
    expect(v.title).toBe('TAVUK SALATASI');
    expect(v.useByDay).toBe('CUM');
    expect(v.allergens?.value).toBe('KEREVİZ · YUMURTA · HARDAL');
  });

  it('allocates unique short IDs', () => {
    const taken = new Set<string>();
    for (let i = 0; i < 300; i++) taken.add(shortId(taken));
    expect(taken.size).toBe(300);
  });

  it('only accepts allergen lists where all 14 are answered', () => {
    expect(allergensComplete(allergenMap([]))).toBe(true);
    expect(allergensComplete({ milk: 'contains' })).toBe(false);
  });
});

describe('voice commands', () => {
  const products = [
    { id: 'salad', names: ['Chicken salad', 'chix salad'] },
    { id: 'shish', names: ['Chicken shish'] },
    { id: 'greek', names: ['Greek salad'] },
    { id: 'bolognese', names: ['Bolognese sauce', 'bolo'] },
    { id: 'lamb', names: ['Lamb shish', 'Kuzu şiş'] },
    { id: 'lentil', names: ['Lentil soup', 'Mercimek çorbası'] },
  ];

  it('understands "chicken salad, two"', () => {
    const r = parseVoiceCommand('Chicken salad, two', 'en', products);
    expect(r.productId).toBe('salad');
    expect(r.quantity).toBe(2);
  });

  it('understands a full sentence with fillers', () => {
    const r = parseVoiceCommand('Milo, can you print two Bolognese sauce labels for me?', 'en', products);
    expect(r.productId).toBe('bolognese');
    expect(r.quantity).toBe(2);
  });

  it('copes with the speech engine writing "to" for two', () => {
    const r = parseVoiceCommand('chicken salad to', 'en', products);
    expect(r.productId).toBe('salad');
    expect(r.quantity).toBe(2);
  });

  it('picks up storage words and digits', () => {
    const r = parseVoiceCommand('3 frozen lamb shish', 'en', products);
    expect(r.productId).toBe('lamb');
    expect(r.quantity).toBe(3);
    expect(r.storage).toBe('frozen');
  });

  it('matches nicknames', () => {
    expect(parseVoiceCommand('chix salad', 'en', products).productId).toBe('salad');
  });

  it('works in Turkish, including suffixes', () => {
    const r = parseVoiceCommand('iki mercimek çorbası', 'tr', products);
    expect(r.productId).toBe('lentil');
    expect(r.quantity).toBe(2);
    const r2 = parseVoiceCommand('kuzu şişten üç tane', 'tr', products);
    expect(r2.productId).toBe('lamb');
    expect(r2.quantity).toBe(3);
  });

  it('offers alternatives instead of guessing when it is ambiguous', () => {
    const r = parseVoiceCommand('chicken', 'en', products);
    expect(r.productId === null || r.alternatives.length > 0).toBe(true);
  });

  it('defaults to one label', () => {
    expect(parseVoiceCommand('greek salad', 'en', products).quantity).toBe(1);
  });
});

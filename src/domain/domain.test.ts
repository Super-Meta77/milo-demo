import { describe, expect, it } from 'vitest';
import { DEMO_STAFF } from '../data/demo';
import { PACK_BY_ID } from '../data/packs';
import { canUseWorkspace, checkPin, isManager, managerForPin, staffFor, workspacesFor } from './access';
import { ALLERGENS, allergenMap, allergensComplete } from './allergens';
import { clock, dayDateTime } from './format';
import { createLabel, ExpiredIngredientError, labelName, labelView, mergeAllergens, mixPart, resolveUseBy, shortId } from './labels';
import { computeUseBy, convertShelfLife, useByState } from './shelfLife';
import { addCalendarDays, addCalendarMonths, fromWall, toWall } from './time';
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

describe('weeks and months', () => {
  const prep = london(2026, 11, 25, 9, 15);

  it('adds whole weeks at the same clock time', () => {
    const u = computeUseBy(prep, { amount: 2, unit: 'weeks' }, 'exact', TZ);
    expect(dayDateTime(u, 'en', TZ)).toBe('Wed 9 Dec 09:15');
  });

  it('adds calendar months, keeping the clock time across the clock change', () => {
    const u = computeUseBy(london(2026, 3, 15, 9, 15), { amount: 1, unit: 'months' }, 'exact', TZ);
    expect(dayDateTime(u, 'en', TZ)).toBe('Wed 15 Apr 09:15');
  });

  it('clamps to the last day of a shorter month', () => {
    const jan31 = london(2026, 1, 31, 9, 15);
    expect(dayDateTime(computeUseBy(jan31, { amount: 1, unit: 'months' }, 'exact', TZ), 'en', TZ)).toBe('Sat 28 Feb 09:15');
    expect(dayDateTime(addCalendarMonths(london(2027, 12, 31, 8, 0), 2, TZ), 'en', TZ)).toBe('Tue 29 Feb 08:00');
  });

  it('converts a shelf life when the manager switches unit', () => {
    expect(convertShelfLife({ amount: 2, unit: 'weeks' }, 'days')).toEqual({ amount: 14, unit: 'days' });
    expect(convertShelfLife({ amount: 3, unit: 'days' }, 'hours')).toEqual({ amount: 72, unit: 'hours' });
    expect(convertShelfLife({ amount: 2, unit: 'days' }, 'months')).toEqual({ amount: 1, unit: 'months' });
    expect(convertShelfLife({ amount: 30, unit: 'days' }, 'hours')).toEqual({ amount: 72, unit: 'hours' });
  });
});

const settings: KitchenSettings = {
  kitchenName: 'Test',
  lang: 'tr',
  labelSize: '40x30',
  showAllergens: true,
  useByRule: 'exact',
  timeZone: TZ,
};
const staff: Staff = { id: 's1', name: 'Ayşe Kaya', initials: 'AK', color: '#000', role: 'kitchen', pin: '2222' };
const salad: Product = {
  id: 'p1',
  department: 'kitchen',
  name: 'Chicken salad',
  names: { en: 'Chicken salad', tr: 'Tavuk salatası' },
  categoryId: 'veg',
  emoji: '🥗',
  shelfLife: { chilled: { amount: 2, unit: 'days' } },
  defaultStorage: 'chilled',
  allergens: allergenMap(['celery', 'eggs', 'mustard']),
  aliases: ['chix salad'],
};
const hummus: Product = {
  ...salad,
  id: 'p2',
  name: 'Hummus',
  names: { en: 'Hummus', tr: 'Humus' },
  shelfLife: { chilled: { amount: 24, unit: 'hours' } },
  allergens: allergenMap(['sesame']),
};
const wrap: Product = {
  ...salad,
  id: 'p3',
  name: 'Chicken wrap',
  names: { en: 'Chicken wrap', tr: 'Tavuk dürüm' },
  categoryId: 'prep',
  shelfLife: { chilled: { amount: 3, unit: 'days' } },
  allergens: allergenMap(['gluten']),
};
const flour: Product = {
  ...salad,
  id: 'p4',
  name: 'Plain flour',
  names: { en: 'Plain flour', tr: 'Un' },
  categoryId: 'dry',
  shelfLife: { opened: { amount: 3, unit: 'months' } },
  defaultStorage: 'opened',
  dateKind: 'bestBefore',
  openedKeep: 'ambient',
  allergens: allergenMap(['gluten']),
};

const make = (product: Product, preppedAt: number, extra: Partial<Parameters<typeof createLabel>[0]> = {}) =>
  createLabel({ product, storage: product.defaultStorage, preppedAt, staff, settings, quantity: 1, takenIds: new Set(), ...extra });

describe('labels', () => {
  it('creates a label snapshot with the right dates and allergens', () => {
    const l = make(salad, london(2026, 11, 25, 9, 15) + 42_000, { quantity: 2 });
    const v = labelView(l, TZ);
    expect(v.title).toBe('CHICKEN SALAD');
    expect(v.prepLabel).toBe('PREPPED');
    expect(v.prepValue).toBe('25 NOV 09:15');
    expect(v.dateLabel).toBe('USE BY');
    expect(v.day).toBe('FRI');
    expect(v.date).toBe('27 NOV');
    expect(v.time).toBe('09:15');
    expect(v.allergens?.value).toBe('CELERY · EGGS · MUSTARD');
    expect(v.storage).toBe('KEEP CHILLED');
    expect(v.staff).toBe('BY AK');
    expect(v.code).toBe(`#${l.id}`);
    expect(l.quantity).toBe(2);
    expect(l.department).toBe('kitchen');
  });

  it('prints in English even when the team works in Turkish', () => {
    const l = make(salad, london(2026, 11, 25, 9, 15));
    expect(settings.lang).toBe('tr');
    expect(l.productName).toBe('Chicken salad');
    const v = labelView(l, TZ);
    expect(v.title).toBe('CHICKEN SALAD');
    expect(v.day).toBe('FRI');
    expect(v.allergens?.value).toBe('CELERY · EGGS · MUSTARD');
    // The app still shows the Turkish name to the team.
    expect(labelName(l, 'tr')).toBe('Tavuk salatası');
  });

  it('marks reprints but never changes the use-by', () => {
    const l = make(salad, london(2026, 11, 25, 9, 15));
    const original = labelView(l, TZ);
    const reprint = labelView(l, TZ, { reprint: true });
    expect(reprint.reprint).toBe('REPRINT');
    expect(original.reprint).toBeNull();
    expect([reprint.day, reprint.date, reprint.time]).toEqual([original.day, original.date, original.time]);
  });

  it('refuses a storage type the product has no shelf life for', () => {
    expect(() => make(salad, Date.now(), { storage: 'frozen' })).toThrow();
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

describe('dry store: opened packs', () => {
  const opened = london(2026, 11, 25, 9, 15);

  it('says OPENED and BEST BEFORE, months ahead, and how to keep it', () => {
    const l = make(flour, opened);
    expect(l.storage).toBe('opened');
    expect(l.dateKind).toBe('bestBefore');
    expect(l.openedKeep).toBe('ambient');
    const v = labelView(l, TZ);
    expect(v.prepLabel).toBe('OPENED');
    expect(v.prepValue).toBe('25 NOV 09:15');
    expect(v.dateLabel).toBe('BEST BEFORE');
    expect(`${v.day} ${v.date}`).toBe('THU 25 FEB');
    expect(v.storage).toBe('AMBIENT');
  });

  it('uses the pack date when it comes first', () => {
    const l = make(flour, opened, { packDate: london(2027, 1, 10, 12, 0) });
    expect(dayDateTime(l.useBy, 'en', TZ)).toBe('Sun 10 Jan 23:59');
    expect(l.packDate).toBe(l.useBy);
  });

  it('ignores a pack date later than the opened shelf life', () => {
    const l = make(flour, opened, { packDate: london(2027, 6, 1, 12, 0) });
    expect(dayDateTime(l.useBy, 'en', TZ)).toBe('Thu 25 Feb 09:15');
  });

  it('defaults to use by and keep chilled', () => {
    const milk: Product = { ...flour, dateKind: undefined, openedKeep: undefined, shelfLife: { opened: { amount: 3, unit: 'days' } } };
    const v = labelView(make(milk, opened), TZ);
    expect(v.dateLabel).toBe('USE BY');
    expect(v.storage).toBe('KEEP CHILLED');
  });
});

describe('Smart Mix', () => {
  const t0 = london(2026, 11, 25, 9, 15);
  const saladLabel = make(salad, t0); // use by Fri 27 Nov 09:15
  const hummusLabel = make(hummus, t0); // use by Thu 26 Nov 09:15

  it('takes the earliest use-by and every allergen from its ingredients', () => {
    const l = make(wrap, t0 + 3_600_000, { mixFrom: [saladLabel, hummusLabel] });
    expect(dayDateTime(l.useBy, 'en', TZ)).toBe('Thu 26 Nov 09:15');
    expect(l.allergens).toEqual(['gluten', 'celery', 'eggs', 'mustard', 'sesame'].sort((a, b) => ALLERGENS.indexOf(a as never) - ALLERGENS.indexOf(b as never)));
    expect(l.mixFrom?.map((p) => p.id)).toEqual([saladLabel.id, hummusLabel.id]);
  });

  it('keeps its own shelf life when that is shorter', () => {
    const long = { ...hummusLabel, useBy: london(2026, 12, 30, 9, 0) };
    const l = make(wrap, t0, { mixFrom: [long] });
    expect(dayDateTime(l.useBy, 'en', TZ)).toBe('Sat 28 Nov 09:15');
  });

  it('says which ingredient set the date', () => {
    const own = london(2026, 11, 28, 9, 15);
    const r = resolveUseBy(own, null, [mixPart(saladLabel), mixPart(hummusLabel)]);
    expect(r.limit).toEqual({ kind: 'mix', part: mixPart(hummusLabel) });
    expect(resolveUseBy(own, null, []).limit).toEqual({ kind: 'own' });
    expect(resolveUseBy(own, london(2026, 11, 27, 23, 59), []).limit).toEqual({ kind: 'pack' });
  });

  it('refuses an ingredient that is past its date', () => {
    const later = london(2026, 11, 26, 10, 0);
    expect(() => make(wrap, later, { mixFrom: [saladLabel, hummusLabel] })).toThrow(ExpiredIngredientError);
    try {
      make(wrap, later, { mixFrom: [saladLabel, hummusLabel] });
    } catch (e) {
      expect((e as ExpiredIngredientError).labelId).toBe(hummusLabel.id);
    }
  });

  it('merges allergens in the standard order without repeats', () => {
    expect(mergeAllergens(['milk'], [{ allergens: ['milk', 'celery'] }, { allergens: ['gluten'] }])).toEqual(
      ALLERGENS.filter((a) => ['milk', 'celery', 'gluten'].includes(a)),
    );
  });
});

describe('access', () => {
  const ayse = DEMO_STAFF.find((s) => s.name.startsWith('Ayşe'))!;
  const tom = DEMO_STAFF.find((s) => s.name.startsWith('Tom'))!;
  const selim = DEMO_STAFF.find((s) => s.role === 'manager')!;

  it('gives each role its workspaces', () => {
    expect(workspacesFor('kitchen')).toEqual(['kitchen']);
    expect(workspacesFor('bar')).toEqual(['bar']);
    expect(workspacesFor('manager')).toEqual(['kitchen', 'bar']);
    expect(canUseWorkspace('kitchen', 'bar')).toBe(false);
    expect(canUseWorkspace('manager', 'bar')).toBe(true);
  });

  it('lists the right people on each login screen', () => {
    const bar = staffFor(DEMO_STAFF, 'bar').map((s) => s.id);
    expect(bar).toContain(tom.id);
    expect(bar).toContain(selim.id);
    expect(bar).not.toContain(ayse.id);
    expect(staffFor(DEMO_STAFF, 'kitchen').map((s) => s.id)).not.toContain(tom.id);
  });

  it('checks personal PINs, and only managers unlock Manage', () => {
    expect(checkPin(ayse, ayse.pin)).toBe(true);
    expect(checkPin(ayse, '0000')).toBe(false);
    expect(checkPin({ pin: '12' }, '12')).toBe(false);
    expect(managerForPin(DEMO_STAFF, selim.pin)?.id).toBe(selim.id);
    expect(managerForPin(DEMO_STAFF, ayse.pin)).toBeUndefined();
    expect(isManager(selim)).toBe(true);
    expect(isManager(tom)).toBe(false);
  });

  it('gives every demo login a different PIN', () => {
    expect(new Set(DEMO_STAFF.map((s) => s.pin)).size).toBe(DEMO_STAFF.length);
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

describe('bar voice and opened packs', () => {
  const vocab = PACK_BY_ID.bar.products.map((p) => ({ id: p.id, names: [p.name, ...Object.values(p.names ?? {}), ...p.aliases].filter(Boolean) as string[] }));

  it('hears "opened"', () => {
    expect(parseVoiceCommand('Oat milk opened', 'en', vocab)).toMatchObject({ productId: 'bar-oat-milk', storage: 'opened' });
  });

  it('ignores bottle and jar words', () => {
    expect(parseVoiceCommand('new bottle of grenadine, opened', 'en', vocab)).toMatchObject({ productId: 'bar-grenadine', storage: 'opened' });
  });

  it('understands Turkish at the bar', () => {
    expect(parseVoiceCommand('Yulaf sütü açıldı', 'tr', vocab)).toMatchObject({ productId: 'bar-oat-milk', storage: 'opened' });
    expect(parseVoiceCommand('İki lime suyu', 'tr', vocab)).toMatchObject({ productId: 'bar-lime-juice', quantity: 2 });
    expect(parseVoiceCommand('Üç nane', 'tr', vocab)).toMatchObject({ productId: 'bar-mint', quantity: 3 });
    expect(parseVoiceCommand('Şeker şurubu', 'tr', vocab).productId).toBe('bar-sugar-syrup');
    expect(parseVoiceCommand('Espresso martini bazı', 'tr', vocab).productId).toBe('bar-espresso-batch');
  });
});
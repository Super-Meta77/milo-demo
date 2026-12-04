import { addCalendarDays, addCalendarMonths, addHours, calendarDayDiff, endOfDay } from './time';
import type { DurationUnit, Lang, ShelfLife, StorageKind, UseByRule } from './types';

/**
 * Use-by = prep (or opening) time + shelf life.
 * Days, weeks and months are calendar steps at the same clock time (so 2 days
 * across a clock change still reads 09:15); hours are exact elapsed hours.
 */
export function computeUseBy(preppedAt: number, shelf: ShelfLife, rule: UseByRule, tz: string): number {
  let raw: number;
  switch (shelf.unit) {
    case 'hours':
      raw = addHours(preppedAt, shelf.amount);
      break;
    case 'weeks':
      raw = addCalendarDays(preppedAt, shelf.amount * 7, tz);
      break;
    case 'months':
      raw = addCalendarMonths(preppedAt, shelf.amount, tz);
      break;
    default:
      raw = addCalendarDays(preppedAt, shelf.amount, tz);
  }
  return rule === 'endOfDay' ? endOfDay(raw, tz) : raw;
}

export const DURATION_UNITS: DurationUnit[] = ['hours', 'days', 'weeks', 'months'];

/** The most a manager can set, per unit. */
export const UNIT_MAX: Record<DurationUnit, number> = { hours: 72, days: 90, weeks: 52, months: 24 };

/** Rough length of each unit in hours, to convert when a manager switches unit. */
const UNIT_HOURS: Record<DurationUnit, number> = { hours: 1, days: 24, weeks: 168, months: 730 };

export function convertShelfLife(s: ShelfLife, unit: DurationUnit): ShelfLife {
  const amount = Math.round((s.amount * UNIT_HOURS[s.unit]) / UNIT_HOURS[unit]);
  return { unit, amount: Math.min(UNIT_MAX[unit], Math.max(1, amount)) };
}

const UNIT_TEXT: Record<Lang, Record<DurationUnit, [string, string, string]>> = {
  // [short, singular, plural]
  en: {
    hours: ['h', 'hour', 'hours'],
    days: ['d', 'day', 'days'],
    weeks: ['w', 'week', 'weeks'],
    months: ['mo', 'month', 'months'],
  },
  tr: {
    hours: ['sa', 'saat', 'saat'],
    days: ['g', 'gün', 'gün'],
    weeks: ['hf', 'hafta', 'hafta'],
    months: ['ay', 'ay', 'ay'],
  },
};

/** "2 days" / "3 months" / "2 gün" */
export function shelfLifeText(shelf: ShelfLife, lang: Lang): string {
  const [, one, many] = UNIT_TEXT[lang][shelf.unit];
  return `${shelf.amount} ${shelf.amount === 1 ? one : many}`;
}

/** "2d" / "24h" / "3mo" (tile badges) */
export function shelfLifeShort(shelf: ShelfLife, lang: Lang): string {
  return `${shelf.amount}${UNIT_TEXT[lang][shelf.unit][0]}`;
}

export type UseByState = 'expired' | 'today' | 'tomorrow' | 'later';

export function useByState(useBy: number, now: number, tz: string): UseByState {
  if (useBy <= now) return 'expired';
  const diff = calendarDayDiff(now, useBy, tz);
  if (diff <= 0) return 'today';
  if (diff === 1) return 'tomorrow';
  return 'later';
}

/** Where a product can be kept: Chiller, Frozen, Dry Store. Defrosted is no longer offered. */
export type KeptIn = Exclude<StorageKind, 'defrosted'>;
export const STORAGE_ORDER: KeptIn[] = ['chilled', 'frozen', 'opened'];

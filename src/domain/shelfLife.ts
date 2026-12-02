import { addCalendarDays, addHours, calendarDayDiff, endOfDay } from './time';
import type { Lang, ShelfLife, StorageKind, UseByRule } from './types';

/**
 * Use-by = prep time + shelf life.
 * "Days" are calendar days at the same clock time (so 2 days across a clock
 * change still reads 09:15); "hours" are exact elapsed hours.
 */
export function computeUseBy(
  preppedAt: number,
  shelf: ShelfLife,
  rule: UseByRule,
  tz: string,
): number {
  const raw =
    shelf.unit === 'days'
      ? addCalendarDays(preppedAt, shelf.amount, tz)
      : addHours(preppedAt, shelf.amount);
  return rule === 'endOfDay' ? endOfDay(raw, tz) : raw;
}

const UNIT_TEXT: Record<Lang, Record<'hours' | 'days', [string, string, string]>> = {
  // [short, singular, plural]
  en: { hours: ['h', 'hour', 'hours'], days: ['d', 'day', 'days'] },
  tr: { hours: ['sa', 'saat', 'saat'], days: ['g', 'gün', 'gün'] },
};

/** "2 days" / "24 hours" / "2 gün" */
export function shelfLifeText(shelf: ShelfLife, lang: Lang): string {
  const [, one, many] = UNIT_TEXT[lang][shelf.unit];
  return `${shelf.amount} ${shelf.amount === 1 ? one : many}`;
}

/** "2d" / "24h" (tile badges) */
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

export const STORAGE_ORDER: StorageKind[] = ['chilled', 'frozen', 'defrosted'];

/**
 * Kitchen-time helpers. Everything is calculated in the kitchen's time zone
 * (Europe/London by default), whatever time zone the phone is set to, and
 * survives the clock changes in March and October.
 */

export interface WallTime {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const HOUR = 3_600_000;
const DAY = 86_400_000;

const formatters = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(tz, f);
  }
  return f;
}

export function toWall(ms: number, tz: string): WallTime {
  const out: Record<string, number> = {};
  for (const p of partsFormatter(tz).formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour === 24 ? 0 : out.hour,
    minute: out.minute,
    second: out.second,
  };
}

function wallAsUtc(w: WallTime): number {
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
}

/** Offset of the zone from UTC at an instant, in ms (London: 0 or +1h). */
export function offsetAt(ms: number, tz: string): number {
  const whole = ms - (((ms % 1000) + 1000) % 1000);
  return wallAsUtc(toWall(whole, tz)) - whole;
}

function sameWall(a: WallTime, b: WallTime): boolean {
  return (
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day &&
    a.hour === b.hour &&
    a.minute === b.minute &&
    a.second === b.second
  );
}

/**
 * The instant at which the kitchen's clock shows this wall time.
 * Repeated hour (October): the earlier instant, so a use-by is never later than intended.
 * Skipped hour (March): moves forward past the gap, like the clock does.
 */
export function fromWall(w: WallTime, tz: string): number {
  const guess = wallAsUtc(w);
  const before = offsetAt(guess - DAY / 2, tz);
  const after = offsetAt(guess + DAY / 2, tz);
  const candidates = [...new Set([guess - before, guess - after])]
    .filter((c) => sameWall(toWall(c, tz), w))
    .sort((a, b) => a - b);
  return candidates.length ? candidates[0] : guess - before;
}

/** Same clock time, N calendar days later (what kitchens mean by "2 days"). */
export function addCalendarDays(ms: number, days: number, tz: string): number {
  const w = toWall(ms, tz);
  const d = new Date(Date.UTC(w.year, w.month - 1, w.day + days));
  return fromWall(
    { ...w, year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() },
    tz,
  );
}

/**
 * Same clock time, N calendar months later. A day that doesn't exist in the
 * target month falls back to its last day (31 Jan + 1 month = 28 or 29 Feb),
 * so the date is never later than the shelf life allows.
 */
export function addCalendarMonths(ms: number, months: number, tz: string): number {
  const w = toWall(ms, tz);
  const first = new Date(Date.UTC(w.year, w.month - 1 + months, 1));
  const year = first.getUTCFullYear();
  const month = first.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return fromWall({ ...w, year, month, day: Math.min(w.day, lastDay) }, tz);
}

export function addHours(ms: number, hours: number): number {
  return ms + hours * HOUR;
}

export function endOfDay(ms: number, tz: string): number {
  return fromWall({ ...toWall(ms, tz), hour: 23, minute: 59, second: 0 }, tz);
}

export function startOfDay(ms: number, tz: string): number {
  return fromWall({ ...toWall(ms, tz), hour: 0, minute: 0, second: 0 }, tz);
}

/** Calendar days from a to b on the kitchen's calendar (b tomorrow = 1). */
export function calendarDayDiff(a: number, b: number, tz: string): number {
  const wa = toWall(a, tz);
  const wb = toWall(b, tz);
  return Math.round(
    (Date.UTC(wb.year, wb.month - 1, wb.day) - Date.UTC(wa.year, wa.month - 1, wa.day)) / DAY,
  );
}

/** Drop seconds: labels show minutes, so the stored time matches the printed one. */
export function toMinute(ms: number): number {
  return ms - (((ms % 60_000) + 60_000) % 60_000);
}

export const TIME = { HOUR, DAY };

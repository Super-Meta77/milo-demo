import { useByState } from '../domain/shelfLife';
import { calendarDayDiff } from '../domain/time';
import type { LabelRecord } from '../domain/types';

export interface ExpiringGroups {
  expired: LabelRecord[];
  today: LabelRecord[];
  tomorrow: LabelRecord[];
  later: LabelRecord[];
}

/**
 * Labels grouped by use-by, built only from the print log.
 * "Passed" only looks back to yesterday, so a long-binned batch doesn't nag forever.
 * Labels someone has checked off, and packs marked finished, are left out:
 * they're dealt with.
 */
export function expiringGroups(labels: LabelRecord[], now: number, tz: string): ExpiringGroups {
  const g: ExpiringGroups = { expired: [], today: [], tomorrow: [], later: [] };
  for (const l of labels) {
    if (l.status === 'failed' || l.resolved || l.finished) continue;
    const s = useByState(l.useBy, now, tz);
    if (s === 'expired') {
      if (calendarDayDiff(l.useBy, now, tz) <= 1) g.expired.push(l);
    } else g[s].push(l);
  }
  const byUseBy = (a: LabelRecord, b: LabelRecord) => a.useBy - b.useBy;
  g.expired.sort(byUseBy);
  g.today.sort(byUseBy);
  g.tomorrow.sort(byUseBy);
  g.later.sort(byUseBy);
  return g;
}

/** Expired labels checked off today, newest first: the record of what was dealt with. */
export function checkedToday(labels: LabelRecord[], now: number, tz: string): LabelRecord[] {
  return labels
    .filter((l) => l.resolved && calendarDayDiff(l.resolved.at, now, tz) === 0)
    .sort((a, b) => b.resolved!.at - a.resolved!.at);
}

export function printedToday(labels: LabelRecord[], now: number, tz: string): LabelRecord[] {
  return labels.filter((l) => calendarDayDiff(l.createdAt, now, tz) === 0).sort((a, b) => b.createdAt - a.createdAt);
}

/** Labels printed on a given day offset (−1 = yesterday). */
export function printedOn(labels: LabelRecord[], now: number, tz: string, dayOffset: number): LabelRecord[] {
  return labels.filter((l) => calendarDayDiff(now, l.createdAt, tz) === dayOffset);
}

export function copies(list: LabelRecord[]): number {
  return list.reduce((n, l) => n + l.quantity, 0);
}

export type RiskLevel = 'low' | 'medium' | 'high';

export interface Risk {
  level: RiskLevel;
  /** Where the thermometer reads, 0 to 1. */
  score: number;
}

const BANDS: Record<RiskLevel, [number, number]> = { low: [0.1, 0.3], medium: [0.4, 0.64], high: [0.74, 0.97] };

/**
 * One reading for the thermometer. Anything past its date is high risk,
 * anything due today is medium; within each band the mercury rises with
 * how much of what's labelled is close to its date.
 */
export function riskFrom(g: ExpiringGroups): Risk {
  const exp = copies(g.expired);
  const today = copies(g.today);
  const tomorrow = copies(g.tomorrow);
  const total = exp + today + tomorrow + copies(g.later);
  const level: RiskLevel = exp > 0 ? 'high' : today > 0 ? 'medium' : 'low';
  const pressure = total ? Math.min(1, ((exp + today * 0.6 + tomorrow * 0.25) / total) * 1.5) : 0;
  const [lo, hi] = BANDS[level];
  return { level, score: lo + (hi - lo) * pressure };
}

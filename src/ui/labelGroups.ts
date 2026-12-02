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
 */
export function expiringGroups(labels: LabelRecord[], now: number, tz: string): ExpiringGroups {
  const g: ExpiringGroups = { expired: [], today: [], tomorrow: [], later: [] };
  for (const l of labels) {
    if (l.status === 'failed') continue;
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

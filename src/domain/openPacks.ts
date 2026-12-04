import { calendarDayDiff } from './time';
import type { LabelRecord } from './types';

/**
 * Open packs: rice, pasta, spices, oils, milk, tins. Every label printed with
 * the "Opened" storage type is a pack that's open somewhere in the venue,
 * until someone marks it finished (used up or binned) or checks it off once
 * its date has passed.
 */

export type OpenPackState = 'expired' | 'soon' | 'ok';

export interface OpenPack {
  label: LabelRecord;
  /** When the pack was opened (the "Opened" time on its label). */
  openedAt: number;
  useBy: number;
  /** Time left until its date, in ms (negative once passed). */
  left: number;
  /** How much of its shelf life after opening has gone, 0 to 1. */
  used: number;
  state: OpenPackState;
}

/** From this share of shelf life used, or the day before its date, a pack is running out. */
const SOON_SHARE = 0.8;

export function isOpenPack(l: LabelRecord): boolean {
  return l.storage === 'opened' && l.status !== 'failed' && !l.finished && !l.resolved;
}

/**
 * Packs that are open now, soonest date first. Like Today's alerts, a pack
 * that went past its date before yesterday drops off, so old labels don't nag
 * forever.
 */
export function openPacks(labels: LabelRecord[], now: number, tz: string): OpenPack[] {
  const out: OpenPack[] = [];
  for (const label of labels) {
    if (!isOpenPack(label)) continue;
    const left = label.useBy - now;
    if (left <= 0 && calendarDayDiff(label.useBy, now, tz) > 1) continue;
    const span = Math.max(1, label.useBy - label.preppedAt);
    const used = Math.min(1, Math.max(0, (now - label.preppedAt) / span));
    const daysLeft = calendarDayDiff(now, label.useBy, tz);
    const state: OpenPackState = left <= 0 ? 'expired' : used >= SOON_SHARE || daysLeft <= 1 ? 'soon' : 'ok';
    out.push({ label, openedAt: label.preppedAt, useBy: label.useBy, left, used, state });
  }
  return out.sort((a, b) => a.useBy - b.useBy);
}

/**
 * The opening time to put on a label. Staff can say a pack was opened
 * earlier (that only brings its date forward), never later than now: a date
 * in the future would stretch the shelf life.
 */
export function openedAtFor(chosen: number | null | undefined, now: number): number {
  return chosen == null || !Number.isFinite(chosen) ? now : Math.min(chosen, now);
}

export interface TimeLeft {
  n: number;
  unit: 'hours' | 'days' | 'weeks' | 'months';
}

/** "6 hrs", "12 days", "4 wks", "5 mths": how long a pack has left, in the unit that reads best. */
export function timeLeft(useBy: number, now: number, tz: string): TimeLeft {
  const hours = (useBy - now) / 3_600_000;
  const days = calendarDayDiff(now, useBy, tz);
  if (hours < 24 || days < 1) return { n: Math.max(1, Math.ceil(hours)), unit: 'hours' };
  if (days < 21) return { n: days, unit: 'days' };
  if (days < 63) return { n: Math.round(days / 7), unit: 'weeks' };
  return { n: Math.round(days / 30.44), unit: 'months' };
}

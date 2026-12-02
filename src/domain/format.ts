import type { Lang } from './types';

const LOCALES: Record<Lang, string> = { en: 'en-GB', tr: 'tr-TR' };

const cache = new Map<string, Intl.DateTimeFormat>();
function fmt(lang: Lang, tz: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${lang}|${tz}|${JSON.stringify(opts)}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(LOCALES[lang], { timeZone: tz, ...opts });
    cache.set(key, f);
  }
  return f;
}

function part(f: Intl.DateTimeFormat, ms: number, type: Intl.DateTimeFormatPartTypes): string {
  return f.formatToParts(new Date(ms)).find((p) => p.type === type)?.value ?? '';
}

export function upper(s: string, lang: Lang): string {
  return s.toLocaleUpperCase(LOCALES[lang]);
}

/** "Fri" / "Cum" */
export function weekdayShort(ms: number, lang: Lang, tz: string): string {
  return part(fmt(lang, tz, { weekday: 'short' }), ms, 'weekday').replace('.', '');
}

/** "Friday" / "Cuma" */
export function weekdayLong(ms: number, lang: Lang, tz: string): string {
  return part(fmt(lang, tz, { weekday: 'long' }), ms, 'weekday');
}

/** "27 Nov" / "27 Kas" */
export function dayMonth(ms: number, lang: Lang, tz: string): string {
  const f = fmt(lang, tz, { day: 'numeric', month: 'short' });
  return `${part(f, ms, 'day')} ${part(f, ms, 'month').replace('.', '')}`;
}

/** "27 November" */
export function dayMonthLong(ms: number, lang: Lang, tz: string): string {
  const f = fmt(lang, tz, { day: 'numeric', month: 'long' });
  return `${part(f, ms, 'day')} ${part(f, ms, 'month')}`;
}

/** "09:15" (24-hour, as kitchens write it) */
export function clock(ms: number, tz: string): string {
  const f = fmt('en', tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return `${part(f, ms, 'hour')}:${part(f, ms, 'minute')}`;
}

/** "Wed 25 Nov 09:15" */
export function dayDateTime(ms: number, lang: Lang, tz: string): string {
  return `${weekdayShort(ms, lang, tz)} ${dayMonth(ms, lang, tz)} ${clock(ms, tz)}`;
}

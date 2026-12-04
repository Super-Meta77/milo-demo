import { useEffect, useMemo, useRef, useState } from 'react';
import { clock, dayMonth, weekdayShort } from '../domain/format';
import { useByState, type UseByState } from '../domain/shelfLife';
import { calendarDayDiff, toWall } from '../domain/time';
import type { Category, Department, Lang, LabelRecord, Product } from '../domain/types';
import { translate, translatePlural, type StringKey, type Vars } from '../i18n/strings';
import { loadLabelFonts } from '../printing/renderLabel';
import { useApp } from '../state/appStore';

/** Kitchen or Bar, as this phone is showing it now. */
export function useWorkspace(): Department {
  return useApp((s) => s.workspace);
}

export function inWorkspace(l: Pick<LabelRecord, 'department'>, ws: Department): boolean {
  return (l.department ?? 'kitchen') === ws;
}

/** This workspace's products. */
export function useWsProducts(): Product[] {
  const ws = useWorkspace();
  const products = useApp((s) => s.products);
  return useMemo(() => products.filter((p) => p.department === ws), [products, ws]);
}

/** This workspace's label history. */
export function useWsLabels(): LabelRecord[] {
  const ws = useWorkspace();
  const labels = useApp((s) => s.labels);
  return useMemo(() => labels.filter((l) => inWorkspace(l, ws)), [labels, ws]);
}

/** A workspace's categories, in their display order (this workspace by default). */
export function useWsCategories(ws?: Department): Category[] {
  const current = useWorkspace();
  const dept = ws ?? current;
  const all = useApp((s) => s.categories);
  return useMemo(() => all.filter((c) => c.department === dept), [all, dept]);
}

/** One category, kept up to date when a manager edits it. Undefined once it's deleted. */
export function useCategory(id: string | null | undefined): Category | undefined {
  return useApp((s) => (id ? s.categories.find((c) => c.id === id) : undefined));
}

/** The current photo of a label's product, if it has one. */
export function useProductPhoto(productId: string): string | undefined {
  return useApp((s) => s.products.find((p) => p.id === productId)?.photo);
}

export function useT() {
  const lang = useApp((s) => s.settings.lang);
  return useMemo(
    () => ({
      lang,
      t: (key: StringKey, vars?: Vars) => translate(lang, key, vars),
      tp: (base: string, n: number, vars?: Vars) => translatePlural(lang, base, n, vars),
    }),
    [lang],
  );
}

/** Current time, refreshed so "expires today" lists stay honest while the app is open. */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

export function useMediaQuery(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

/**
 * A laptop or projector wide enough for the presenter panel beside the phone.
 * Demo-only extras (stage badges, printer tricks) appear there, never on a real phone.
 */
export function usePresenting(): boolean {
  return useMediaQuery('(min-width: 1060px) and (hover: hover)');
}

export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void loadLabelFonts().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}

/** Keeps showing the last value while a sheet animates closed. */
export function useSticky<T>(value: T | null | undefined): T | null {
  const ref = useRef<T | null>(null);
  if (value != null) ref.current = value;
  return value ?? ref.current;
}

export function greetingKey(now: number, tz: string): StringKey {
  const h = toWall(now, tz).hour;
  return h < 12 ? 'greet.morning' : h < 17 ? 'greet.afternoon' : 'greet.evening';
}

export interface UseByText {
  state: UseByState;
  main: string;
  sub: string;
}

/** "11:40 · Today", "Fri · 09:15", "Passed · 10:20" for list chips. */
export function useByText(useBy: number, now: number, lang: Lang, tz: string): UseByText {
  const state = useByState(useBy, now, tz);
  const t = (k: StringKey) => translate(lang, k);
  if (state === 'expired') return { state, main: clock(useBy, tz), sub: t('rel.passed') };
  if (state === 'today') return { state, main: clock(useBy, tz), sub: t('rel.today') };
  if (state === 'tomorrow') return { state, main: clock(useBy, tz), sub: t('rel.tomorrow') };
  return { state, main: weekdayShort(useBy, lang, tz), sub: dayMonth(useBy, lang, tz) };
}

/** "Today 09:15", "Yesterday 14:02", "Mon 25 Nov 09:15" */
export function whenText(ms: number, now: number, lang: Lang, tz: string): string {
  const diff = calendarDayDiff(ms, now, tz);
  if (diff === 0) return `${translate(lang, 'rel.today')} ${clock(ms, tz)}`;
  if (diff === 1) return `${translate(lang, 'rel.yesterday')} ${clock(ms, tz)}`;
  if (diff === -1) return `${translate(lang, 'rel.tomorrow')} ${clock(ms, tz)}`;
  return `${weekdayShort(ms, lang, tz)} ${dayMonth(ms, lang, tz)} ${clock(ms, tz)}`;
}

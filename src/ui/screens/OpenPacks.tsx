import { motion } from 'motion/react';
import { ChevronRight, PackageCheck, PackageOpen, Plus } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { isDryStore } from '../../data/categories';
import { dayMonth } from '../../domain/format';
import { labelName } from '../../domain/labels';
import { openPacks, timeLeft, type OpenPack, type OpenPackState } from '../../domain/openPacks';
import { calendarDayDiff } from '../../domain/time';
import type { Lang, LabelRecord } from '../../domain/types';
import { translate } from '../../i18n/strings';
import { activeStaff, useApp } from '../../state/appStore';
import { useUi } from '../../state/uiStore';
import { CloseButton, Sheet, Thumb } from '../components/primitives';
import { useCategory, useNow, useProductPhoto, useSticky, useT, useWorkspace, useWsCategories, useWsLabels } from '../hooks';
import { copies } from '../labelGroups';
import { CheckOffButton } from './Today';

/** An opened pack was used up or binned: off the list, with Undo. */
export function finishPack(label: LabelRecord, lang: Lang) {
  const me = activeStaff(useApp.getState());
  if (!me) return;
  useApp.getState().finishLabel(label.id, me);
  useUi.getState().showToast(translate(lang, 'packs.finishedToast', { name: labelName(label, lang) }), 'ok', {
    label: translate(lang, 'common.undo'),
    run: () => useApp.getState().unfinishLabel(label.id),
  });
}

/** This workspace's open packs, optionally for one category. */
export function useOpenPacks(categoryId?: string): OpenPack[] {
  const labels = useWsLabels();
  const tz = useApp((s) => s.settings.timeZone);
  const now = useNow(60_000);
  return useMemo(
    () => openPacks(labels, now, tz).filter((p) => !categoryId || p.label.categoryId === categoryId),
    [labels, now, tz, categoryId],
  );
}

/** "12 days left", "4 wks left". */
function useLeftText() {
  const { t, tp } = useT();
  const tz = useApp((s) => s.settings.timeZone);
  return (useBy: number, now: number) => {
    const l = timeLeft(useBy, now, tz);
    return { main: tp(`packs.n.${l.unit}`, l.n), sub: t('packs.left') };
  };
}

/** What's open and what runs out next. Opens the list. In a category, and on Today. */
export function OpenPacksCard({ categoryId, always }: { categoryId?: string; always?: boolean }) {
  const { t, tp, lang } = useT();
  const packs = useOpenPacks(categoryId);
  const left = useLeftText();
  const now = useNow(60_000);
  if (!packs.length && !always) return null;
  const expired = packs.filter((p) => p.state === 'expired');
  const next = packs.find((p) => p.state !== 'expired');
  const n = copies(packs.map((p) => p.label));
  const sub = expired.length
    ? tp('packs.cardExpired', copies(expired.map((p) => p.label)))
    : next
      ? t('packs.cardNext', { name: labelName(next.label, lang), left: `${left(next.useBy, now).main} ${left(next.useBy, now).sub}` })
      : t('packs.cardNone');
  return (
    <motion.button
      className={`packs-card${expired.length ? ' bad' : next?.state === 'soon' ? ' soon' : ''}`}
      onClick={() => useUi.getState().set({ openPacks: { categoryId } })}
      whileTap={{ scale: 0.98 }}
    >
      <span className="packs-ic">
        <PackageOpen size={22} />
      </span>
      <span className="row-main">
        <span className="packs-t">{n ? tp('packs.count', n) : t('packs.title')}</span>
        <span className="packs-s">{sub}</span>
      </span>
      {expired.length > 0 && <span className="count-badge">{copies(expired.map((p) => p.label))}</span>}
      <ChevronRight size={19} color="var(--text-3)" />
    </motion.button>
  );
}

/* ---------- The list ---------- */

export function OpenPacksSheet() {
  const live = useUi((s) => s.openPacks);
  const sticky = useSticky(live);
  const close = () => useUi.getState().set({ openPacks: null });
  return (
    <Sheet open={!!live} onClose={close} full label="Open packs">
      {sticky && <OpenPacksBody key={sticky.categoryId ?? 'all'} start={sticky.categoryId} onClose={close} />}
    </Sheet>
  );
}

function OpenPacksBody({ start, onClose }: { start?: string; onClose: () => void }) {
  const { t, lang } = useT();
  const ws = useWorkspace();
  const all = useOpenPacks();
  const cats = useWsCategories();
  const [cat, setCat] = useState<string | undefined>(start);
  const shown = cat ? all.filter((p) => p.label.categoryId === cat) : all;
  // Only categories that have something open, plus the one asked for.
  const chips = cats.filter((c) => c.id === cat || all.some((p) => p.label.categoryId === c.id));
  const chipRow = useRef<HTMLDivElement>(null);
  // Opened from a category: bring its chip into view, it may sit past the edge.
  useLayoutEffect(() => {
    const row = chipRow.current;
    const chip = row?.querySelector<HTMLElement>('.chip.active');
    if (!row || !chip) return;
    const box = row.getBoundingClientRect();
    const scale = box.width / row.offsetWidth || 1; // the desktop stage is scaled
    const over = (chip.getBoundingClientRect().right - box.right) / scale;
    if (over > 0) row.scrollLeft += over + 20;
  }, []);

  const groups: { state: OpenPackState; title: string }[] = [
    { state: 'expired', title: t('packs.h.expired') },
    { state: 'soon', title: t('packs.h.soon') },
    { state: 'ok', title: t('packs.h.ok') },
  ];

  const labelNew = () => {
    const dry = cats.find((c) => isDryStore(c.id));
    useUi.getState().set({ openPacks: null, tab: 'labels', search: '', category: cat ?? dry?.id ?? 'all' });
  };

  return (
    <>
      <div className="sheet-head">
        <span className="packs-ic big">
          <PackageOpen size={24} />
        </span>
        <div className="title">
          <div className="h2">{t('packs.title')}</div>
          <div className="faint" style={{ fontSize: 13, fontWeight: 650, marginTop: 2 }}>
            {t('packs.sub', { ws: t(`ws.${ws}`), n: copies(all.map((p) => p.label)) })}
          </div>
        </div>
        <CloseButton onClick={onClose} label={t('common.close')} />
      </div>
      <div className="sheet-body packs-body">
        <p className="packs-lead">{t('packs.lead')}</p>
        {chips.length > 0 && (
          <div className="chips packs-chips" ref={chipRow}>
            <button className={`chip${!cat ? ' active' : ''}`} onClick={() => setCat(undefined)}>
              {t('packs.all')}
              <span className="chip-n">{copies(all.map((p) => p.label))}</span>
            </button>
            {chips.map((c) => (
              <button key={c.id} className={`chip${cat === c.id ? ' active' : ''}`} onClick={() => setCat(c.id)}>
                <span className="e">{c.emoji}</span>
                {c.names[lang]}
                <span className="chip-n">{copies(all.filter((p) => p.label.categoryId === c.id).map((p) => p.label))}</span>
              </button>
            ))}
          </div>
        )}
        {shown.length === 0 ? (
          <div className="empty" style={{ paddingTop: 30 }}>
            <span className="big">📦</span>
            <div>{t('packs.empty')}</div>
          </div>
        ) : (
          groups.map((g) => {
            const list = shown.filter((p) => p.state === g.state);
            if (!list.length) return null;
            return (
              <section key={g.state}>
                <div className={`packs-h ${g.state}`}>
                  {g.title}
                  <span className="count">{copies(list.map((p) => p.label))}</span>
                </div>
                <div className="list" style={{ margin: 0 }}>
                  {list.map((p) => (
                    <PackRow key={p.label.id} pack={p} />
                  ))}
                </div>
              </section>
            );
          })
        )}
        {shown.length > 0 && <div className="packs-foot">{t('packs.footNote')}</div>}
      </div>
      <div className="sheet-footer">
        <button className="btn btn-primary btn-block" onClick={labelNew}>
          <Plus size={19} strokeWidth={2.6} />
          {t('packs.openNew')}
        </button>
      </div>
    </>
  );
}

function PackRow({ pack }: { pack: OpenPack }) {
  const { t, tp, lang } = useT();
  const tz = useApp((s) => s.settings.timeZone);
  const now = useNow(60_000);
  const photo = useProductPhoto(pack.label.productId);
  const cat = useCategory(pack.label.categoryId);
  const left = useLeftText()(pack.useBy, now);
  const ago = calendarDayDiff(pack.openedAt, now, tz);
  const l = pack.label;
  return (
    <div className={`row has-action open-pack ${pack.state}`}>
      <button className="row-hit" onClick={() => useUi.getState().set({ labelDetailId: l.id })}>
        <Thumb emoji={l.emoji} photo={photo} color={cat?.color} />
        <span className="row-main">
          <span className="row-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{labelName(l, lang)}</span>
            {l.quantity > 1 && <span className="faint">×{l.quantity}</span>}
          </span>
          <span className="row-sub">
            {t('packs.opened', { date: dayMonth(pack.openedAt, lang, tz) })} · {ago === 0 ? t('packs.agoToday') : tp('packs.ago', ago)} · {l.staffInitials}
          </span>
          <span className="pack-bar" aria-hidden>
            <i style={{ width: `${Math.round(pack.used * 100)}%` } as CSSProperties} />
          </span>
        </span>
        <span className={`ub ${pack.state === 'expired' ? 'expired' : pack.state === 'soon' ? 'today' : ''}`}>
          {pack.state === 'expired' ? t('rel.passed') : left.main}
          <small>{pack.state === 'expired' ? dayMonth(pack.useBy, lang, tz) : left.sub}</small>
        </span>
      </button>
      {pack.state === 'expired' ? <CheckOffButton label={l} /> : <FinishButton label={l} />}
    </div>
  );
}

export function FinishButton({ label }: { label: LabelRecord }) {
  const { t, lang } = useT();
  return (
    <motion.button
      className="check-btn finish labelled"
      onClick={() => finishPack(label, lang)}
      whileTap={{ scale: 0.9 }}
      aria-label={`${t('packs.finish')}: ${labelName(label, lang)}`}
      title={t('packs.finishLong')}
    >
      <PackageCheck size={18} strokeWidth={2.4} />
      <span>{t('packs.finish')}</span>
    </motion.button>
  );
}

import { motion } from 'motion/react';
import {
  CalendarClock,
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  Clock,
  Layers,
  PackageCheck,
  Printer,
  Sparkles,
  Tag,
  Thermometer,
  TriangleExclamationPoint,
  Undo2,
  X,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { firstName } from '../../data/demo';
import { clock, dayMonthLong, weekdayLong } from '../../domain/format';
import { labelName, labelView } from '../../domain/labels';
import type { LabelRecord } from '../../domain/types';
import { LABEL_SIZES } from '../../printing/labelSizes';
import { checkLabelFit } from '../../printing/renderLabel';
import { activeStaff, useApp } from '../../state/appStore';
import { usePrinter } from '../../state/printerStore';
import { useUi, type TodayFilter } from '../../state/uiStore';
import { AllergenFitNotice } from '../components/AllergenFitNotice';
import { StorageIcon } from '../components/bits';
import { LabelPreview } from '../components/LabelPreview';
import { CloseButton, Emblem, Sheet, Stepper, Thumb } from '../components/primitives';
import { greetingKey, useByText, useCategory, useFontsReady, useNow, useProductPhoto, useSticky, useT, useWsLabels, whenText } from '../hooks';
import { checkedToday, copies, expiringGroups, printedToday, riskFrom, type RiskLevel } from '../labelGroups';
import { checkOff } from './Categories';
import { finishPack, OpenPacksCard } from './OpenPacks';
import { PrintingView } from './PrintSheet';

type SectionKey = 'expired' | 'today' | 'tomorrow' | 'later' | 'labelled' | 'checked';

const SECTION_ICON: Record<SectionKey, ReactNode> = {
  expired: <TriangleExclamationPoint size={16} strokeWidth={2.5} />,
  today: <Clock size={16} strokeWidth={2.5} />,
  tomorrow: <CalendarClock size={16} strokeWidth={2.5} />,
  later: <CalendarDays size={16} strokeWidth={2.5} />,
  labelled: <Tag size={16} strokeWidth={2.5} />,
  checked: <CircleCheck size={16} strokeWidth={2.5} />,
};

export function Today() {
  const { t, lang } = useT();
  const labels = useWsLabels();
  const tz = useApp((s) => s.settings.timeZone);
  const me = useApp(activeStaff);
  const now = useNow(30_000);
  const filter = useUi((s) => s.todayFilter);
  const setFilter = (f: TodayFilter) => useUi.getState().set({ todayFilter: filter === f ? 'all' : f });
  const groups = useMemo(() => expiringGroups(labels, now, tz), [labels, now, tz]);
  const printed = useMemo(() => printedToday(labels, now, tz), [labels, now, tz]);
  const checked = useMemo(() => checkedToday(labels, now, tz), [labels, now, tz]);
  const showChecked = (filter === 'all' || filter === 'expired') && checked.length > 0;
  const risk = useMemo(() => riskFrom(groups), [groups]);
  const open = (id: string) => useUi.getState().set({ labelDetailId: id });

  const all: { key: SectionKey; title: string; list: LabelRecord[] }[] = [
    { key: 'expired', title: t('today.h.expired'), list: groups.expired },
    { key: 'today', title: t('today.h.today'), list: groups.today },
    { key: 'tomorrow', title: t('today.h.tomorrow'), list: groups.tomorrow },
    { key: 'later', title: t('today.h.later'), list: groups.later },
  ];
  const sections =
    filter === 'all'
      ? all.filter((s) => s.list.length)
      : filter === 'printed'
        ? [{ key: 'labelled' as const, title: t('today.h.labelled'), list: printed }]
        : all.filter((s) => s.key === filter);

  const tiles: { f: TodayFilter; cls: string; n: number; label: string; icon: ReactNode }[] = [
    { f: 'expired', cls: 'red', n: copies(groups.expired), label: t('today.tile.expired'), icon: SECTION_ICON.expired },
    { f: 'today', cls: 'orange', n: copies(groups.today), label: t('today.tile.today'), icon: SECTION_ICON.today },
    { f: 'tomorrow', cls: 'yellow', n: copies(groups.tomorrow), label: t('today.tile.tomorrow'), icon: SECTION_ICON.tomorrow },
    { f: 'printed', cls: 'green', n: copies(printed), label: t('today.tile.labelled'), icon: SECTION_ICON.labelled },
  ];

  return (
    <div className="screen">
      <div className="page-head">
        <h1 className="h1">{t('today.title')}</h1>
        <div className="sub">
          {weekdayLong(now, lang, tz)} {dayMonthLong(now, lang, tz)}
        </div>
      </div>

      <RiskThermometer level={risk.level} score={risk.score} n={risk.level === 'high' ? copies(groups.expired) : copies(groups.today)} />

      <div className="risk-tiles" role="tablist">
        {tiles.map((x) => (
          <motion.button
            key={x.f}
            role="tab"
            aria-selected={filter === x.f}
            className={`risk-tile ${x.cls}${filter === x.f ? ' active' : ''}${filter !== 'all' && filter !== x.f ? ' dim' : ''}`}
            onClick={() => setFilter(x.f)}
            whileTap={{ scale: 0.94 }}
          >
            <span className="rt-ic">{x.icon}</span>
            <span className="rt-n">{x.n}</span>
            <span className="rt-l">{x.label}</span>
          </motion.button>
        ))}
      </div>

      {filter === 'all' && <OpenPacksCard />}

      {filter !== 'all' && (
        <div style={{ padding: '12px 18px 0' }}>
          <button className="chip" onClick={() => useUi.getState().set({ todayFilter: 'all' })}>
            <X size={15} />
            {t('today.showAll')}
          </button>
        </div>
      )}

      {sections.some((s) => s.list.length) ? (
        sections.map((s) => (
          <section key={s.key}>
            <div className={`risk-h ${s.key}`}>
              <span className="ic">{SECTION_ICON[s.key]}</span>
              {s.title}
              <span className="count">{copies(s.list)}</span>
            </div>
            {s.key === 'expired' && s.list.length > 0 && <div className="risk-hint">{t('resolve.hint')}</div>}
            {s.list.length ? (
              <div className="list">
                {s.list.map((l) => (
                  <LabelRow
                    key={l.id}
                    label={l}
                    now={now}
                    showPrintedAt={s.key === 'labelled'}
                    onClick={() => open(l.id)}
                    action={s.key === 'expired' ? <CheckOffButton label={l} /> : undefined}
                  />
                ))}
              </div>
            ) : (
              <div className="card faint" style={{ textAlign: 'center', fontWeight: 650 }}>
                {t('today.emptyFilter')}
              </div>
            )}
          </section>
        ))
      ) : (
        <Empty filtered={filter !== 'all'} />
      )}

      {showChecked && (
        <section>
          <div className="risk-h checked">
            <span className="ic">{SECTION_ICON.checked}</span>
            {t('today.h.checked')}
            <span className="count">{copies(checked)}</span>
          </div>
          <div className="list">
            {checked.map((l) => (
              <LabelRow key={l.id} label={l} now={now} onClick={() => open(l.id)} />
            ))}
          </div>
        </section>
      )}

      <button className="brief-card" onClick={() => useUi.getState().set({ briefOpen: true })}>
        <Emblem />
        <div style={{ flex: 1, minWidth: 0 }}>
          <span className="preview-badge">
            <Sparkles size={11} />
            {t('brief.badge')}
          </span>
          <div className="t">{t('brief.title', { greeting: t(greetingKey(now, tz)), name: me ? firstName(me.name) : '' })}</div>
          <div className="b">{groups.today.length ? t('brief.cardBody', { n: copies(groups.today) }) : t('brief.cardBodyNone')}</div>
        </div>
        <ChevronRight size={20} color="var(--text-3)" />
      </button>
    </div>
  );
}

/** The client's thermometer: one glance tells the shift how risky the fridge is. */
function RiskThermometer({ level, score, n }: { level: RiskLevel; score: number; n: number }) {
  const { t } = useT();
  const body = level === 'high' ? t('risk.highBody', { n }) : level === 'medium' ? t('risk.mediumBody', { n }) : t('risk.lowBody');
  return (
    <div className={`thermo-card ${level}`}>
      <div className="thermo-top">
        <span className="thermo-ic">
          <Thermometer size={18} strokeWidth={2.5} />
        </span>
        <span className="thermo-title">{t('risk.title')}</span>
        <span className={`risk-pill ${level}`}>{t(`risk.${level}`)}</span>
      </div>
      <div className="thermo" aria-label={`${t('risk.title')}: ${t(`risk.${level}`)}`} role="meter" aria-valuenow={Math.round(score * 100)} aria-valuemin={0} aria-valuemax={100}>
        <span className="thermo-bulb" />
        <span className="thermo-tube">
          <span className="thermo-scale" />
          <motion.span
            className="thermo-cover"
            initial={{ width: '100%' }}
            animate={{ width: `${(1 - score) * 100}%` }}
            transition={{ duration: 1, ease: [0.2, 0.7, 0.2, 1], delay: 0.1 }}
          />
          <i style={{ left: '33.3%' }} />
          <i style={{ left: '66.6%' }} />
        </span>
      </div>
      <div className="thermo-legend">
        <span>{t('risk.low')}</span>
        <span>{t('risk.medium')}</span>
        <span>{t('risk.high')}</span>
      </div>
      <div className="thermo-body">{body}</div>
    </div>
  );
}

function Empty({ filtered }: { filtered: boolean }) {
  const { t } = useT();
  return (
    <div className="empty">
      <span className="big">🏷️</span>
      <div>{filtered ? t('today.emptyFilter') : t('today.empty')}</div>
    </div>
  );
}

function StatusTag({ label }: { label: LabelRecord }) {
  const { t } = useT();
  if (label.status === 'printed') {
    return label.reprints.length ? <span className="tag info">{t('today.reprinted')}</span> : null;
  }
  const cls = label.status === 'failed' ? 'bad' : label.status === 'uncertain' ? 'warn' : 'info';
  return <span className={`tag ${cls}`}>{t(`today.status.${label.status}`)}</span>;
}

/** ✓ on an expired row: someone checked it and dealt with it. */
export function CheckOffButton({ label }: { label: LabelRecord }) {
  const { t, lang } = useT();
  return (
    <motion.button
      className="check-btn"
      onClick={() => checkOff(label, lang)}
      whileTap={{ scale: 0.88 }}
      aria-label={`${t('resolve.button')}: ${labelName(label, lang)}`}
      title={t('resolve.button')}
    >
      <Check size={20} strokeWidth={3} />
    </motion.button>
  );
}

export function LabelRow({
  label,
  now,
  onClick,
  showPrintedAt,
  action,
}: {
  label: LabelRecord;
  now: number;
  onClick: () => void;
  showPrintedAt?: boolean;
  /** A button at the end of the row (e.g. ✓ for an expired label). */
  action?: ReactNode;
}) {
  const { t, lang } = useT();
  const tz = useApp((s) => s.settings.timeZone);
  const photo = useProductPhoto(label.productId);
  const ub = useByText(label.useBy, now, lang, tz);
  const cat = useCategory(label.categoryId);
  const first = showPrintedAt ? whenText(label.createdAt, now, lang, tz).split(' ').slice(-1)[0] : `#${label.id}`;
  const content = (
    <>
      <Thumb emoji={label.emoji} photo={photo} color={cat?.color} />
      <span className="row-main">
        <span className="row-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{labelName(label, lang)}</span>
          {label.quantity > 1 && <span className="faint">×{label.quantity}</span>}
        </span>
        {label.resolved ? (
          <span className="row-sub" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            {first}
            <span className="tag ok">
              <Check size={10} strokeWidth={3} />
              {t('resolve.tag', { who: label.resolved.staffInitials, time: clock(label.resolved.at, tz) })}
            </span>
          </span>
        ) : (
          <span className="row-sub" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            {first}
            <span style={{ opacity: 0.5 }}>·</span>
            <StorageIcon kind={label.storage} size={12} />
            <span style={{ opacity: 0.5 }}>·</span>
            {t('today.by', { who: label.staffInitials })}
            {label.mixFrom?.length ? (
              <span className="tag info">
                <Layers size={10} />
                {t('today.mix')}
              </span>
            ) : null}
            <StatusTag label={label} />
          </span>
        )}
      </span>
      <span className={`ub ${ub.state === 'later' ? '' : ub.state}`}>
        {ub.main}
        <small>{ub.sub}</small>
      </span>
    </>
  );
  if (!action) {
    return (
      <button className={`row${label.resolved ? ' done' : ''}`} onClick={onClick}>
        {content}
      </button>
    );
  }
  return (
    <div className="row has-action">
      <button className="row-hit" onClick={onClick}>
        {content}
      </button>
      {action}
    </div>
  );
}

/** Tap a label in Today: everything on it, and a reprint that never changes the use-by. */
export function LabelDetail() {
  const id = useUi((s) => s.labelDetailId);
  const sticky = useSticky(id);
  const close = () => useUi.getState().set({ labelDetailId: null });
  return (
    <Sheet open={!!id} onClose={close} label="Label">
      {sticky && <LabelDetailBody key={sticky} id={sticky} onClose={close} />}
    </Sheet>
  );
}

function LabelDetailBody({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, lang } = useT();
  const label = useApp((s) => s.labels.find((l) => l.id === id));
  const staff = useApp((s) => s.staff);
  const tz = useApp((s) => s.settings.timeZone);
  const sizeId = useApp((s) => s.settings.labelSize);
  const photo = useProductPhoto(label?.productId ?? '');
  const cat = useCategory(label?.categoryId);
  const fontsReady = useFontsReady();
  const now = useNow(15_000);
  const [n, setN] = useState(1);
  const [jobId, setJobId] = useState<string | null>(null);

  const fit = useMemo(
    () => (label && fontsReady ? checkLabelFit(labelView(label, tz, { reprint: true }), LABEL_SIZES[sizeId]) : null),
    [label, tz, sizeId, fontsReady],
  );

  if (!label) return null;
  if (jobId) return <PrintingView jobId={jobId} record={label} copies={n} reprint onClose={onClose} />;

  const expired = label.useBy <= now;
  const resolved = label.resolved;
  const finished = label.finished;
  const finisher = finished ? (staff.find((s) => s.id === finished.staffId)?.name ?? finished.staffInitials) : '';
  const checker = resolved ? (staff.find((s) => s.id === resolved.staffId)?.name ?? resolved.staffInitials) : '';
  const who = staff.find((s) => s.id === label.staffId)?.name ?? label.staffInitials;
  const reprintCopies = label.reprints.reduce((a, r) => a + r.copies, 0);
  const opened = label.storage === 'opened';
  const cut = fit && !fit.ok;

  return (
    <>
      <div className="sheet-head">
        <Thumb className="ps-emoji" emoji={label.emoji} photo={photo} color={cat?.color} />
        <div className="title">
          <div className="ps-name">{labelName(label, lang)}</div>
          <div className="ps-sub">{t('detail.title', { id: label.id })}</div>
        </div>
        <CloseButton onClick={onClose} label={t('common.close')} />
      </div>
      <div className="sheet-body">
        <div className="paper-stage" style={{ opacity: expired ? 0.55 : 1 }}>
          <LabelPreview record={label} width={240} reprint />
        </div>
        <div className="facts">
          <div className="fact">
            <div className="l">{opened ? t('detail.opened') : t('detail.prepped')}</div>
            <div className="v">{whenText(label.preppedAt, now, lang, tz)}</div>
          </div>
          <div className="fact">
            <div className="l">{label.dateKind === 'bestBefore' ? t('detail.bestBefore') : t('detail.useBy')}</div>
            <div className="v" style={{ color: expired ? 'var(--red)' : undefined }}>
              {whenText(label.useBy, now, lang, tz)}
            </div>
          </div>
          <div className="fact">
            <div className="l">{t('detail.by')}</div>
            <div className="v">{who}</div>
          </div>
          <div className="fact">
            <div className="l">{t('detail.storage')}</div>
            <div className="v" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <StorageIcon kind={label.storage} />
              {opened ? t(`keep.${label.openedKeep ?? 'chilled'}`) : t(`storage.${label.storage}`)}
            </div>
          </div>
          <div className="fact">
            <div className="l">{t('detail.printed')}</div>
            <div className="v">×{label.quantity}</div>
          </div>
          <div className="fact">
            <div className="l">{t('detail.reprints')}</div>
            <div className="v">{reprintCopies ? `×${reprintCopies}` : '—'}</div>
          </div>
          {label.packDate && (
            <div className="fact" style={{ gridColumn: '1 / -1' }}>
              <div className="l">{t('detail.packDate')}</div>
              <div className="v">{whenText(label.packDate, now, lang, tz)}</div>
            </div>
          )}
        </div>

        {label.mixFrom?.length ? (
          <>
            <div className="mini-h">
              <Layers size={14} />
              {t('detail.madeFrom')}
            </div>
            <div className="list" style={{ margin: 0 }}>
              {label.mixFrom.map((part) => (
                <button
                  key={part.id}
                  className="row"
                  style={{ minHeight: 50 }}
                  onClick={() => useApp.getState().labels.some((l) => l.id === part.id) && useUi.getState().set({ labelDetailId: part.id })}
                >
                  <span style={{ fontSize: 20 }}>{part.emoji}</span>
                  <span className="row-main">
                    <span className="row-title" style={{ display: 'block', fontSize: 14 }}>
                      {part.productName}
                    </span>
                    <span className="row-sub">#{part.id}</span>
                  </span>
                  <span className="row-end" style={{ fontSize: 12.5, fontWeight: 700 }}>
                    {whenText(part.useBy, now, lang, tz)}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : null}

        {finished ? (
          <div className="notice ok" style={{ marginTop: 14 }}>
            <PackageCheck size={20} />
            <span>{t('packs.finishedNote', { who: finisher, when: whenText(finished.at, now, lang, tz) })}</span>
          </div>
        ) : resolved ? (
          <div className="notice ok" style={{ marginTop: 14 }}>
            <CircleCheck size={20} />
            <span>{t('resolve.note', { who: checker, when: whenText(resolved.at, now, lang, tz) })}</span>
          </div>
        ) : expired ? (
          <div className="notice bad" style={{ marginTop: 14 }}>
            <TriangleExclamationPoint size={20} />
            <span>{t('detail.expiredNote')}</span>
          </div>
        ) : cut ? (
          <AllergenFitNotice record={label} reprint />
        ) : (
          <div className="notice info" style={{ marginTop: 14 }}>
            <Printer size={20} />
            <span>{t('detail.reprintNote', { date: whenText(label.useBy, now, lang, tz) })}</span>
          </div>
        )}
      </div>
      <div className="sheet-footer">
        {opened && !finished && !resolved && !expired && label.status !== 'failed' && (
          <button
            className="btn btn-secondary btn-block"
            style={{ marginBottom: 10 }}
            onClick={() => {
              finishPack(label, lang);
              onClose();
            }}
          >
            <PackageCheck size={18} />
            {t('packs.finishLong')}
          </button>
        )}
        {finished ? (
          <button className="btn btn-secondary btn-block" onClick={() => useApp.getState().unfinishLabel(label.id)}>
            <Undo2 size={18} />
            {t('packs.unfinish')}
          </button>
        ) : resolved ? (
          <button className="btn btn-secondary btn-block" onClick={() => useApp.getState().unresolveLabel(label.id)}>
            <Undo2 size={18} />
            {t('resolve.undo')}
          </button>
        ) : expired ? (
          // Reprinting is blocked once the date has passed: what's left is to check it off.
          <button
            className="btn btn-primary btn-lg btn-block"
            onClick={() => {
              checkOff(label, lang);
              onClose();
            }}
          >
            <Check size={20} strokeWidth={3} />
            {t('resolve.buttonLong')}
          </button>
        ) : (
          <div className="print-row">
            <Stepper value={n} onChange={setN} max={10} small label={t('print.quantity')} />
            <button className="btn btn-primary btn-lg" disabled={!!cut} onClick={() => setJobId(usePrinter.getState().submit(label.id, n, 'reprint'))}>
              <Printer size={20} strokeWidth={2.4} />
              {t('detail.reprint')}
              {n > 1 ? ` ×${n}` : ''}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

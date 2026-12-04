import { motion } from 'motion/react';
import { CalendarClock, CalendarDays, ChevronRight, CircleCheck, Clock, Tag, Thermometer, TriangleExclamationPoint, X } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { firstName } from '../../data/demo';
import type { LabelRecord } from '../../domain/types';
import { activeStaff, useApp } from '../../state/appStore';
import { useUi, type TodayFilter } from '../../state/uiStore';
import { PreviewBadge } from '../components/bits';
import { Emblem } from '../components/primitives';
import { greetingKey, useNow, useT, useWsLabels } from '../hooks';
import { checkedToday, copies, expiringGroups, printedToday, riskFrom, type RiskLevel } from '../labelGroups';
import { OpenPacksCard } from './OpenPacks';
import { CheckOffButton, LabelRow } from './Today';

type SectionKey = 'expired' | 'today' | 'tomorrow' | 'later' | 'labelled' | 'checked';

const SECTION_ICON: Record<SectionKey, ReactNode> = {
  expired: <TriangleExclamationPoint size={16} strokeWidth={2.5} />,
  today: <Clock size={16} strokeWidth={2.5} />,
  tomorrow: <CalendarClock size={16} strokeWidth={2.5} />,
  later: <CalendarDays size={16} strokeWidth={2.5} />,
  labelled: <Tag size={16} strokeWidth={2.5} />,
  checked: <CircleCheck size={16} strokeWidth={2.5} />,
};

/**
 * History (the screen that used to be Today): the risk thermometer, four
 * colour tiles that filter the list, labels by use-by, what was checked off
 * today, and the morning brief.
 */
export function History() {
  const { t } = useT();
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
      <h1 className="sr-only">{t('history.title')}</h1>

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
          <PreviewBadge label={t('brief.badge')} />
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

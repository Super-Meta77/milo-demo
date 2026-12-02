import { ChevronRight, Printer, Sparkles, TriangleExclamationPoint } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import { CATEGORY_BY_ID } from '../../data/categories';
import { dayMonthLong, weekdayLong } from '../../domain/format';
import { labelName } from '../../domain/labels';
import type { LabelRecord } from '../../domain/types';
import { useApp } from '../../state/appStore';
import { usePrinter } from '../../state/printerStore';
import { useUi } from '../../state/uiStore';
import { StorageIcon } from '../components/bits';
import { LabelPreview } from '../components/LabelPreview';
import { CloseButton, Emblem, Segmented, Sheet, Stepper } from '../components/primitives';
import { greetingKey, useByText, useNow, useSticky, useT, whenText } from '../hooks';
import { copies, expiringGroups, printedToday } from '../labelGroups';
import { PrintingView } from './PrintSheet';

type Filter = 'expiring' | 'printed';

export function Today() {
  const { t, lang } = useT();
  const labels = useApp((s) => s.labels);
  const tz = useApp((s) => s.settings.timeZone);
  const now = useNow(30_000);
  const [filter, setFilter] = useState<Filter>('expiring');
  const groups = useMemo(() => expiringGroups(labels, now, tz), [labels, now, tz]);
  const printed = useMemo(() => printedToday(labels, now, tz), [labels, now, tz]);
  const open = (id: string) => useUi.getState().set({ labelDetailId: id });

  const sections: { key: string; cls: string; title: string; list: LabelRecord[] }[] = [
    { key: 'expired', cls: 'expired', title: t('today.expired'), list: groups.expired },
    { key: 'today', cls: 'today', title: t('today.expiresToday'), list: groups.today },
    { key: 'tomorrow', cls: 'tomorrow', title: t('today.expiresTomorrow'), list: groups.tomorrow },
    { key: 'later', cls: '', title: t('today.later'), list: groups.later },
  ];

  return (
    <div className="screen">
      <div className="page-head">
        <h1 className="h1">{t('today.title')}</h1>
        <div className="sub">
          {weekdayLong(now, lang, tz)} {dayMonthLong(now, lang, tz)}
        </div>
      </div>

      <button className="brief-card" onClick={() => useUi.getState().set({ briefOpen: true })}>
        <Emblem />
        <div style={{ flex: 1, minWidth: 0 }}>
          <span className="preview-badge">
            <Sparkles size={11} />
            {t('brief.badge')}
          </span>
          <div className="t">{t('brief.title', { greeting: t(greetingKey(now, tz)) })}</div>
          <div className="b">
            {groups.today.length
              ? t('brief.cardBody', { n: copies(groups.today) })
              : t('brief.cardBodyNone')}
          </div>
        </div>
        <ChevronRight size={20} color="var(--text-3)" />
      </button>

      <div className="stats">
        <div className="stat amber">
          <div className="n">{copies(groups.today)}</div>
          <div className="l">{t('today.stat.today')}</div>
        </div>
        <div className="stat blue">
          <div className="n">{copies(groups.tomorrow)}</div>
          <div className="l">{t('today.stat.tomorrow')}</div>
        </div>
        <div className="stat">
          <div className="n">{copies(printed)}</div>
          <div className="l">{t('today.stat.printed')}</div>
        </div>
      </div>

      <div style={{ padding: '16px 18px 0' }}>
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'expiring', label: t('today.filter.expiring') },
            { value: 'printed', label: t('today.filter.printed') },
          ]}
        />
      </div>

      {filter === 'expiring' ? (
        sections.some((s) => s.list.length) ? (
          sections
            .filter((s) => s.list.length)
            .map((s) => (
              <section key={s.key}>
                <div className={`group-h ${s.cls}`}>
                  {s.key === 'expired' && <TriangleExclamationPoint size={14} />}
                  {s.title}
                  <span className="count">{copies(s.list)}</span>
                </div>
                <div className="list">
                  {s.list.map((l) => (
                    <LabelRow key={l.id} label={l} now={now} onClick={() => open(l.id)} />
                  ))}
                </div>
              </section>
            ))
        ) : (
          <Empty />
        )
      ) : printed.length ? (
        <>
          <div className="group-h">
            {t('today.printed')}
            <span className="count">{copies(printed)}</span>
          </div>
          <div className="list">
            {printed.map((l) => (
              <LabelRow key={l.id} label={l} now={now} showPrintedAt onClick={() => open(l.id)} />
            ))}
          </div>
        </>
      ) : (
        <Empty />
      )}
    </div>
  );
}

function Empty() {
  const { t } = useT();
  return (
    <div className="empty">
      <span className="big">🏷️</span>
      <div>{t('today.empty')}</div>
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

export function LabelRow({
  label,
  now,
  onClick,
  showPrintedAt,
}: {
  label: LabelRecord;
  now: number;
  onClick: () => void;
  showPrintedAt?: boolean;
}) {
  const { t, lang } = useT();
  const tz = useApp((s) => s.settings.timeZone);
  const ub = useByText(label.useBy, now, lang, tz);
  const cat = CATEGORY_BY_ID[label.categoryId];
  const first = showPrintedAt ? whenText(label.createdAt, now, lang, tz).split(' ').slice(-1)[0] : `#${label.id}`;
  return (
    <button className="row" onClick={onClick}>
      <span className="row-emoji" style={{ '--c': cat?.color } as CSSProperties}>
        {label.emoji}
      </span>
      <span className="row-main">
        <span className="row-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{labelName(label, lang)}</span>
          {label.quantity > 1 && <span className="faint">×{label.quantity}</span>}
        </span>
        <span className="row-sub" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {first}
          <span style={{ opacity: 0.5 }}>·</span>
          <StorageIcon kind={label.storage} size={12} />
          <span style={{ opacity: 0.5 }}>·</span>
          {t('today.by', { who: label.staffInitials })}
          <StatusTag label={label} />
        </span>
      </span>
      <span className={`ub ${ub.state === 'later' ? '' : ub.state}`}>
        {ub.main}
        <small>{ub.sub}</small>
      </span>
    </button>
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
  const now = useNow(15_000);
  const [n, setN] = useState(1);
  const [jobId, setJobId] = useState<string | null>(null);

  if (!label) return null;
  if (jobId) return <PrintingView jobId={jobId} record={label} copies={n} reprint onClose={onClose} />;

  const cat = CATEGORY_BY_ID[label.categoryId];
  const expired = label.useBy <= now;
  const who = staff.find((s) => s.id === label.staffId)?.name ?? label.staffInitials;
  const reprintCopies = label.reprints.reduce((a, r) => a + r.copies, 0);

  return (
    <>
      <div className="sheet-head">
        <span className="ps-emoji" style={{ '--c': cat?.color } as CSSProperties}>
          {label.emoji}
        </span>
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
            <div className="l">{t('detail.prepped')}</div>
            <div className="v">{whenText(label.preppedAt, now, lang, tz)}</div>
          </div>
          <div className="fact">
            <div className="l">{t('detail.useBy')}</div>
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
              {t(`storage.${label.storage}`)}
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
        </div>
        {expired ? (
          <div className="notice bad" style={{ marginTop: 14 }}>
            <TriangleExclamationPoint size={20} />
            <span>{t('detail.expiredNote')}</span>
          </div>
        ) : (
          <div className="notice info" style={{ marginTop: 14 }}>
            <Printer size={20} />
            <span>{t('detail.reprintNote', { date: whenText(label.useBy, now, lang, tz) })}</span>
          </div>
        )}
      </div>
      <div className="sheet-footer">
        <div className="print-row">
          <Stepper value={n} onChange={setN} max={10} small label={t('print.quantity')} />
          <button
            className="btn btn-primary btn-lg"
            disabled={expired}
            onClick={() => setJobId(usePrinter.getState().submit(label.id, n, 'reprint'))}
          >
            <Printer size={20} strokeWidth={2.4} />
            {t('detail.reprint')}
            {n > 1 ? ` ×${n}` : ''}
          </button>
        </div>
      </div>
    </>
  );
}

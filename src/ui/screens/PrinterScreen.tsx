import { Bluetooth, Check, MonitorSmartphone, Printer, RotateCcw, Trash, Unplug } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import { isManager } from '../../domain/access';
import { clock, dayMonth } from '../../domain/format';
import { labelName, lastPrinted } from '../../domain/labels';
import { calendarDayDiff } from '../../domain/time';
import { webBluetoothAvailable } from '../../printing/drivers/zebraBle';
import { activeStaff, useApp } from '../../state/appStore';
import { usePrinter, type PrintJob } from '../../state/printerStore';
import { useUi } from '../../state/uiStore';
import { PrinterPill } from '../components/bits';
import { PrinterArt } from '../components/PrinterArt';
import { useCategory, useNow, usePresenting, useT, useWorkspace } from '../hooks';
import { rememberPrinter } from '../printerPref';

/** Ways to make the demo printer misbehave, to show how Milo copes mid-service. */
export const PRINTER_TRICKS = [
  { what: 'paperOut', key: 'printer.simPaper', short: 'panel.trick.paperOut' },
  { what: 'headOpen', key: 'printer.simLid', short: 'panel.trick.headOpen' },
  { what: 'drop', key: 'printer.simDrop', short: 'panel.trick.drop' },
  { what: 'fix', key: 'printer.simFix', short: 'printer.simFix' },
] as const;

export function PrinterScreen() {
  const { t, lang } = useT();
  const p = usePrinter();
  const labelSize = useApp((s) => s.settings.labelSize);
  const tz = useApp((s) => s.settings.timeZone);
  const labels = useApp((s) => s.labels);
  const me = useApp(activeStaff);
  const manager = useUi((s) => isManager(me) || s.managerUnlocked);
  const ws = useWorkspace();
  const now = useNow(60_000);
  // Demo-only extras live beside the presenter panel; on a phone only a manager sees the printer tricks.
  const presenting = usePresenting();
  const last = useMemo(() => lastPrinted(labels, ws), [labels, ws]);
  const lastWhen = (at: number) => {
    const days = calendarDayDiff(at, now, tz);
    return days === 0 ? clock(at, tz) : days === 1 ? t('rel.yesterday') : dayMonth(at, lang, tz);
  };
  const printSecs = p.driverKind === 'zebra' && p.lastPrintMs != null ? ` · ${(p.lastPrintMs / 1000).toFixed(1)} s` : '';
  const [testJob, setTestJob] = useState<string | null>(null);
  const testState = p.jobs.find((j) => j.id === testJob)?.state;

  const connected = p.conn === 'connected' && !!p.driverKind;
  const led = !p.driverKind
    ? '#3a423e'
    : p.condition === 'paperOut'
      ? '#ff6b5e'
      : p.condition === 'headOpen' || p.conn !== 'connected'
        ? '#ffb547'
        : '#86d65c';
  const queue = p.jobs.filter((j) => j.kind !== 'test' || j.state !== 'done');

  return (
    <div className="screen">
      <div className="page-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 className="h1">{t('printer.title')}</h1>
        {presenting && (
          <span className="tag warn" title={t('kitchen.aboutBody')}>
            {t('app.prototype')}
          </span>
        )}
      </div>

      <div className="printer-hero">
        <div className="art">
          <PrinterArt led={led} blinking={p.jobs.some((j) => j.state === 'printing') || p.conn === 'connecting'} />
        </div>
        <div className="name">{p.driverKind ? p.driverName : t('printer.disconnected')}</div>
        <div className="model">{p.driverKind ? p.driverModel : 'Zebra ZD411d · Bluetooth LE'}</div>
        <div className="state">
          <PrinterPill />
          {p.driverKind === 'demo' && <span className="sim-chip">{t('printer.simulated')}</span>}
        </div>
      </div>

      {!p.driverKind ? (
        <div style={{ display: 'grid', gap: 10, padding: '14px 18px 0' }}>
          <ConnectOptions />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, padding: '14px 18px 0' }}>
          <button
            className="btn btn-secondary"
            disabled={!connected}
            onClick={() => setTestJob(usePrinter.getState().submit(`test-${Date.now()}`, 1, 'test'))}
          >
            {testState === 'done' ? <Check size={18} color="var(--green)" /> : <Printer size={18} />}
            {testState === 'printing' || testState === 'pending' ? t('print.printing') : t('printer.test')}
          </button>
          <button
            className="btn btn-ghost"
            onClick={() => {
              rememberPrinter(null);
              void usePrinter.getState().disconnect();
            }}
          >
            <Unplug size={18} />
            {t('printer.disconnect')}
          </button>
        </div>
      )}

      {p.driverKind && (
        <div className="kv">
          <div className="stat">
            <div className="n" style={{ fontSize: 17 }}>
              {last ? lastWhen(last.at) : '—'}
            </div>
            <div className="l clamp">
              {last ? `${t('printer.lastPrint')}: ${labelName(last.label, lang)}${printSecs}` : t('printer.lastPrint')}
            </div>
          </div>
          <div className="stat">
            <div className="n" style={{ fontSize: 17 }}>
              {p.driverKind === 'demo' ? p.rollLeft.toLocaleString('en-GB') : '—'}
            </div>
            <div className="l">{t('printer.roll')}</div>
          </div>
          <div className="stat">
            <div className="n" style={{ fontSize: 17 }}>
              {labelSize.replace('x', '×')}
            </div>
            <div className="l">{t('printer.labelSize')} · mm</div>
          </div>
        </div>
      )}

      <div className="section-h">
        <span className="t">{t('printer.queue')}</span>
        <span className="a">{queue.filter((j) => j.state !== 'done').length || ''}</span>
      </div>
      {queue.length ? (
        <div className="list">
          {[...queue].reverse().map((j) => (
            <JobRow key={j.id} job={j} />
          ))}
        </div>
      ) : (
        <div className="card faint" style={{ textAlign: 'center', fontWeight: 650 }}>
          {t('printer.queueEmpty')}
        </div>
      )}

      {p.driverKind && (
        <>
          <div className="section-h">
            <span className="t">{t('printer.connection')}</span>
          </div>
          <div style={{ display: 'grid', gap: 10, padding: '0 18px' }}>
            <ConnectOptions />
          </div>
        </>
      )}

      {p.driverKind === 'demo' && manager && !presenting && (
        <>
          <div className="section-h">
            <span className="t">{t('printer.demoControls')}</span>
          </div>
          <div className="card">
            <div className="muted" style={{ fontSize: 13.5, fontWeight: 600 }}>
              {t('printer.demoHint')}
            </div>
            <div className="sim-grid">
              {PRINTER_TRICKS.map((x) => (
                <button key={x.what} className={`btn ${x.what === 'fix' ? 'btn-orange' : 'btn-secondary'}`} onClick={() => p.simulate(x.what)}>
                  {t(x.key)}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function ConnectOptions() {
  const { t } = useT();
  const kind = usePrinter((s) => s.driverKind);
  const conn = usePrinter((s) => s.conn);
  const error = usePrinter((s) => s.error);
  const bt = webBluetoothAvailable();
  return (
    <>
      <button
        className="option-card"
        disabled={!bt}
        onClick={async () => {
          await usePrinter.getState().connectZebra();
          if (usePrinter.getState().driverKind === 'zebra') rememberPrinter('zebra');
        }}
        style={kind === 'zebra' ? { borderColor: 'var(--green)' } : undefined}
      >
        <span className="ic" style={{ background: 'color-mix(in srgb, var(--blue) 14%, transparent)', color: 'var(--blue)' }}>
          <Bluetooth size={22} />
        </span>
        <span style={{ flex: 1 }}>
          <div className="t">{t('printer.connectZebra')}</div>
          <div className="s">{bt ? t('printer.connectZebraHint') : t('printer.noBluetooth')}</div>
        </span>
        {kind === 'zebra' && conn === 'connected' && <Check color="var(--green)" />}
      </button>
      <button
        className="option-card"
        onClick={async () => {
          rememberPrinter('demo');
          await usePrinter.getState().useDemo();
        }}
        style={kind === 'demo' ? { borderColor: 'var(--green)' } : undefined}
      >
        <span className="ic" style={{ background: 'color-mix(in srgb, var(--green) 14%, transparent)', color: 'var(--green)' }}>
          <MonitorSmartphone size={22} />
        </span>
        <span style={{ flex: 1 }}>
          <div className="t">{t('printer.useDemo')}</div>
          <div className="s">Zebra ZD411d · {t('printer.simulated')}</div>
        </span>
        {kind === 'demo' && conn === 'connected' && <Check color="var(--green)" />}
      </button>
      {error && <div className="notice bad">{t('printer.zebraFailed', { error })}</div>}
    </>
  );
}

function JobRow({ job }: { job: PrintJob }) {
  const { t, lang } = useT();
  const label = useApp((s) => s.labels.find((l) => l.id === job.labelId));
  const cat = useCategory(label?.categoryId);
  const name = job.kind === 'test' ? t('printer.test') : label ? labelName(label, lang) : job.labelId;

  const tag =
    job.state === 'done' ? (
      <span className="tag ok">
        <Check size={11} strokeWidth={3} />
        {t('printer.jobDone')}
      </span>
    ) : job.state === 'waiting' ? (
      <span className="tag warn">{job.reason === 'reconnecting' ? t('printer.reconnecting') : t(`today.status.queued`)}</span>
    ) : job.state === 'failed' ? (
      <span className="tag bad">{t('today.status.failed')}</span>
    ) : job.state === 'uncertain' ? (
      <span className="tag warn">{t('today.status.uncertain')}</span>
    ) : (
      <span className="tag info">{t('today.status.printing')}</span>
    );

  return (
    <div className="row">
      <span className="row-emoji" style={{ '--c': cat?.color ?? '#888' } as CSSProperties}>
        {job.kind === 'test' ? '🧪' : (label?.emoji ?? '🏷️')}
      </span>
      <span className="row-main">
        <span className="row-title" style={{ display: 'block' }}>
          {name}
          {job.copies > 1 && <span className="faint"> ×{job.copies}</span>}
        </span>
        <span className="row-sub" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {job.kind === 'reprint' ? t('detail.reprint') : job.kind === 'test' ? 'TEST' : `#${job.labelId}`}
          {tag}
        </span>
      </span>
      {(job.state === 'failed' || job.state === 'uncertain') && (
        <span className="row-end">
          <button className="icon-btn" onClick={() => usePrinter.getState().retry(job.id)} aria-label={t('common.tryAgain')}>
            <RotateCcw size={18} />
          </button>
        </span>
      )}
      {job.state !== 'printing' && job.state !== 'done' && (
        <span className="row-end">
          <button className="icon-btn" onClick={() => usePrinter.getState().dismiss(job.id)} aria-label={t('common.delete')}>
            <Trash size={18} />
          </button>
        </span>
      )}
    </div>
  );
}

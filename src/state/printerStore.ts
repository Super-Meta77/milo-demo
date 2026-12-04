import { create } from 'zustand';
import { labelView } from '../domain/labels';
import type { LabelRecord } from '../domain/types';
import { DemoPrinter } from '../printing/drivers/demoPrinter';
import { PrintError, type DriverKind, type PrinterCondition, type PrinterDriver } from '../printing/drivers/types';
import { ZebraBlePrinter } from '../printing/drivers/zebraBle';
import { LABEL_SIZES } from '../printing/labelSizes';
import { loadLabelFonts, renderLabel } from '../printing/renderLabel';
import { useApp } from './appStore';

export type ConnState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';
export type JobState = 'pending' | 'waiting' | 'printing' | 'done' | 'failed' | 'uncertain';
export type WaitReason = 'noPrinter' | 'paperOut' | 'headOpen' | 'reconnecting';
export type JobKind = 'new' | 'reprint' | 'test';

export interface PrintJob {
  id: string;
  labelId: string;
  copies: number;
  kind: JobKind;
  state: JobState;
  reason?: WaitReason;
  error?: string;
  createdAt: number;
  ms?: number;
}

interface PrinterState {
  driverKind: DriverKind | null;
  driverName: string;
  driverModel: string;
  conn: ConnState;
  condition: PrinterCondition;
  jobs: PrintJob[];
  lastPrintMs: number | null;
  rollLeft: number;
  error: string | null;

  useDemo(): Promise<void>;
  connectZebra(): Promise<void>;
  disconnect(): Promise<void>;
  /** Queue a label. One call is one job, whatever happens next. */
  submit(labelId: string, copies: number, kind: JobKind): string;
  retry(jobId: string): void;
  dismiss(jobId: string): void;
  simulate(what: 'paperOut' | 'headOpen' | 'drop' | 'fix'): void;
}

const ROLL = 2000;
let driver: PrinterDriver | null = null;
let running = false;
let poller: ReturnType<typeof setInterval> | null = null;
/** Synthetic records for test prints, which are not part of the label history. */
const testRecords = new Map<string, LabelRecord>();

export const usePrinter = create<PrinterState>()((set, get) => {
  const patchJob = (id: string, patch: Partial<PrintJob>) =>
    set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) }));

  const recordFor = (job: PrintJob): LabelRecord | undefined =>
    job.kind === 'test' ? testRecords.get(job.labelId) : useApp.getState().labels.find((l) => l.id === job.labelId);

  const setLabelStatus = (job: PrintJob, status: LabelRecord['status']) => {
    if (job.kind === 'new') useApp.getState().patchLabel(job.labelId, { status });
  };

  /** Re-check a stuck printer every few seconds, so jobs resume by themselves. */
  const ensurePoller = () => {
    const waiting = get().jobs.some((j) => j.state === 'waiting' && (j.reason === 'paperOut' || j.reason === 'headOpen'));
    if (waiting && !poller) poller = setInterval(() => void run(), 3000);
    if (!waiting && poller) {
      clearInterval(poller);
      poller = null;
    }
  };

  async function run(): Promise<void> {
    if (running) return;
    running = true;
    try {
      for (;;) {
        const job = get().jobs.find((j) => j.state === 'pending' || j.state === 'waiting');
        if (!job) break;

        if (!driver) {
          patchJob(job.id, { state: 'waiting', reason: 'noPrinter' });
          break;
        }
        if (!driver.isConnected()) {
          set({ conn: 'reconnecting' });
          patchJob(job.id, { state: 'waiting', reason: 'reconnecting' });
          try {
            await driver.connect();
            set({ conn: 'connected' });
          } catch {
            set({ conn: 'disconnected' });
            patchJob(job.id, { state: 'waiting', reason: 'noPrinter' });
            break;
          }
        }

        const cond = await driver.condition().catch((): PrinterCondition => 'unknown');
        set({ condition: cond === 'unknown' ? 'ready' : cond });
        if (cond === 'paperOut' || cond === 'headOpen') {
          patchJob(job.id, { state: 'waiting', reason: cond });
          break;
        }

        const record = recordFor(job);
        if (!record) {
          patchJob(job.id, { state: 'failed', error: 'Label not found' });
          continue;
        }

        const { settings } = useApp.getState();
        await loadLabelFonts();
        const view = labelView(record, settings.timeZone, { reprint: job.kind === 'reprint' });
        const { bitmap, fit } = renderLabel(view, LABEL_SIZES[settings.labelSize]);
        if (!fit.ok) {
          // The screens stop this before it gets here; never print cut-off allergens anyway.
          patchJob(job.id, { state: 'failed', error: 'Allergens do not fit on this label size' });
          setLabelStatus(job, 'failed');
          continue;
        }

        patchJob(job.id, { state: 'printing', reason: undefined });
        setLabelStatus(job, 'printing');
        try {
          await driver.print(bitmap, job.copies);
          const ms = Date.now() - job.createdAt;
          patchJob(job.id, { state: 'done', ms });
          set((s) => ({ lastPrintMs: ms, rollLeft: Math.max(0, s.rollLeft - job.copies) }));
          setLabelStatus(job, 'printed');
          if (job.kind === 'reprint') {
            const who = useApp.getState().staff.find((x) => x.id === useApp.getState().activeStaffId);
            useApp.getState().addReprint(job.labelId, { at: Date.now(), copies: job.copies, staffInitials: who?.initials ?? '' });
          }
        } catch (e) {
          // If any of the job reached the printer, it may have printed: never resend by ourselves.
          const reached = e instanceof PrintError ? e.reachedPrinter : true;
          patchJob(job.id, { state: reached ? 'uncertain' : 'failed', error: e instanceof Error ? e.message : String(e) });
          setLabelStatus(job, reached ? 'uncertain' : 'failed');
          if (!driver.isConnected()) set({ conn: 'disconnected' });
        }
      }
    } finally {
      running = false;
      ensurePoller();
      // Keep the list short: finished jobs older than a minute drop off.
      const cutoff = Date.now() - 60_000;
      set((s) => ({ jobs: s.jobs.filter((j) => j.state !== 'done' || j.createdAt > cutoff) }));
    }
  }

  function attach(d: PrinterDriver) {
    driver = d;
    d.onDisconnect(() => set({ conn: 'disconnected' }));
    set({ driverKind: d.kind, driverName: d.name, driverModel: d.model });
  }

  return {
    driverKind: null,
    driverName: '',
    driverModel: '',
    conn: 'disconnected',
    condition: 'ready',
    jobs: [],
    lastPrintMs: null,
    rollLeft: ROLL - 154,
    error: null,

    async useDemo() {
      if (driver && driver.kind !== 'demo') await driver.disconnect();
      attach(new DemoPrinter());
      set({ conn: 'connecting', error: null, condition: 'ready' });
      await driver!.connect();
      set({ conn: 'connected' });
      void run();
    },

    async connectZebra() {
      const z = new ZebraBlePrinter();
      set({ error: null });
      try {
        await z.choose();
        set({ conn: 'connecting' });
        await z.connect();
        if (driver && driver !== z) await driver.disconnect();
        attach(z);
        set({ conn: 'connected', driverName: z.name });
        void run();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        // Closing the browser's device picker is not an error worth shouting about.
        set({ conn: driver?.isConnected() ? 'connected' : 'disconnected', error: /cancel/i.test(msg) ? null : msg });
      }
    },

    async disconnect() {
      await driver?.disconnect();
      driver = null;
      set({ driverKind: null, driverName: '', driverModel: '', conn: 'disconnected' });
    },

    submit(labelId, copies, kind) {
      const id = `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      if (kind === 'test') {
        const { settings, staff, activeStaffId, workspace } = useApp.getState();
        const who = staff.find((x) => x.id === activeStaffId);
        const now = Date.now();
        testRecords.set(labelId, {
          id: 'TEST',
          department: workspace,
          productId: 'test',
          productName: 'Test label',
          emoji: '🧪',
          categoryId: workspace === 'bar' ? 'drinks' : 'prep',
          storage: 'chilled',
          dateKind: 'useBy',
          preppedAt: now,
          useBy: now + 2 * 86_400_000,
          staffId: who?.id ?? '',
          staffInitials: who?.initials ?? 'MILO',
          allergens: ['eggs', 'milk'],
          showAllergens: settings.showAllergens,
          quantity: 1,
          createdAt: now,
          reprints: [],
          status: 'queued',
        });
      }
      set((s) => ({ jobs: [...s.jobs, { id, labelId, copies, kind, state: 'pending', createdAt: Date.now() }] }));
      void run();
      return id;
    },

    retry(jobId) {
      patchJob(jobId, { state: 'pending', error: undefined, reason: undefined, createdAt: Date.now() });
      void run();
    },

    dismiss(jobId) {
      set((s) => ({ jobs: s.jobs.filter((j) => j.id !== jobId) }));
      ensurePoller();
    },

    simulate(what) {
      if (!(driver instanceof DemoPrinter)) return;
      if (what === 'drop') {
        driver.simulateDrop();
        return;
      }
      if (what === 'fix') {
        driver.setFault('ready');
        set({ condition: 'ready' });
        if (get().rollLeft === 0) set({ rollLeft: ROLL });
        void run();
        return;
      }
      driver.setFault(what);
      set({ condition: what });
    },
  };
});

/** Wait for a job to settle (done, failed or uncertain). Waiting jobs keep the promise open. */
export function jobById(id: string | null): PrintJob | undefined {
  return id ? usePrinter.getState().jobs.find((j) => j.id === id) : undefined;
}

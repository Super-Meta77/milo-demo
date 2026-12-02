import { AnimatePresence, motion } from 'motion/react';
import { Check, CircleExclamationPoint, Mic, Printer, TriangleExclamationPoint } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CATEGORY_BY_ID } from '../../data/categories';
import { allergenName, ALLERGEN_EMOJI } from '../../domain/allergens';
import { createLabel, productName, shortId } from '../../domain/labels';
import { shelfLifeText, STORAGE_ORDER } from '../../domain/shelfLife';
import { calendarDayDiff } from '../../domain/time';
import { clock, dayMonth, weekdayShort } from '../../domain/format';
import type { LabelRecord, Product, StorageKind } from '../../domain/types';
import { activeStaff, useApp } from '../../state/appStore';
import { usePrinter, type PrintJob } from '../../state/printerStore';
import { useUi, type PrintSheetState } from '../../state/uiStore';
import { StorageIcon } from '../components/bits';
import { LabelPreview } from '../components/LabelPreview';
import { PrinterArt } from '../components/PrinterArt';
import { CloseButton, Segmented, Sheet, Stepper } from '../components/primitives';
import { useNow, useSticky, useT } from '../hooks';

export function PrintSheet() {
  const ps = useUi((s) => s.printSheet);
  const sticky = useSticky(ps);
  const close = () => useUi.getState().set({ printSheet: null });
  return (
    <Sheet open={!!ps} onClose={close} label="Print">
      {sticky && <PrintSheetBody key={`${sticky.productId}|${sticky.heard ?? ''}`} init={sticky} onClose={close} />}
    </Sheet>
  );
}

function PrintSheetBody({ init, onClose }: { init: PrintSheetState; onClose: () => void }) {
  const { t, tp, lang } = useT();
  const product = useApp((s) => s.products.find((p) => p.id === init.productId));
  const settings = useApp((s) => s.settings);
  const me = useApp(activeStaff);
  const labels = useApp((s) => s.labels);
  const now = useNow(15_000);

  const storages = useMemo(() => STORAGE_ORDER.filter((k) => product?.shelfLife[k]), [product]);
  const [storage, setStorage] = useState<StorageKind>(() =>
    init.storage && product?.shelfLife[init.storage] ? init.storage : (product?.defaultStorage ?? 'chilled'),
  );
  const [qty, setQty] = useState(init.quantity ?? 1);
  const [draftId] = useState(() => shortId(new Set(labels.map((l) => l.id))));
  const [jobId, setJobId] = useState<string | null>(null);
  const [printed, setPrinted] = useState<LabelRecord | null>(null);

  const staff = me ?? { id: '-', name: '', initials: '··', color: '#888' };
  const draft = useMemo(() => {
    if (!product) return null;
    return { ...createLabel({ product, storage, preppedAt: now, staff, settings, quantity: qty, takenIds: new Set() }), id: draftId };
  }, [product, storage, now, staff, settings, qty, draftId]);

  if (!product || !draft) return null;

  const print = () => {
    if (jobId) return; // one tap, one job
    const record: LabelRecord = {
      ...createLabel({ product, storage, preppedAt: Date.now(), staff, settings, quantity: qty, takenIds: new Set() }),
      id: draftId,
    };
    useApp.getState().addLabel(record);
    useApp.getState().bumpUsage(product.id);
    setPrinted(record);
    setJobId(usePrinter.getState().submit(record.id, qty, 'new'));
  };

  if (jobId && printed) {
    return <PrintingView jobId={jobId} record={printed} copies={qty} onClose={onClose} />;
  }

  const cat = CATEGORY_BY_ID[product.categoryId];
  const shelf = product.shelfLife[storage]!;
  const days = calendarDayDiff(now, draft.useBy, settings.timeZone);
  const hours = Math.round((draft.useBy - now) / 3_600_000);

  return (
    <>
      <div className="sheet-head">
        <span className="ps-emoji" style={{ '--c': cat?.color } as CSSProperties}>
          {product.emoji}
        </span>
        <div className="title">
          <div className="ps-name">{productName(product, lang)}</div>
          <div className="ps-sub">
            {cat?.names[lang]} · {shelfLifeText(shelf, lang)}
          </div>
        </div>
        <CloseButton onClick={onClose} label={t('common.close')} />
      </div>

      <div className="sheet-body">
        {init.heard && (
          <div className="heard">
            <Mic size={16} />“{init.heard}”
          </div>
        )}
        {storages.length > 1 && (
          <Segmented<StorageKind>
            tall
            value={storage}
            onChange={setStorage}
            options={storages.map((k) => ({
              value: k,
              label: (
                <>
                  <StorageIcon kind={k} size={16} />
                  {t(`storage.${k}`)}
                </>
              ),
              sub: shelfLifeText(product.shelfLife[k]!, lang),
            }))}
          />
        )}

        <div className="paper-stage">
          <LabelPreview record={draft} width={262} />
          <div className="paper-caption">
            <span>{settings.labelSize.replace('x', ' × ')} mm</span>
            <span className="sep" />
            <span>203 dpi</span>
            <span className="sep" />
            <span>{lang === 'tr' ? 'basılacağı gibi' : 'exactly as printed'}</span>
          </div>
        </div>

        <div className="useby-line">
          <div>
            <div className="lbl">{t('print.useBy')}</div>
            <div className="val">
              {weekdayShort(draft.useBy, lang, settings.timeZone)} {dayMonth(draft.useBy, lang, settings.timeZone)} ·{' '}
              {clock(draft.useBy, settings.timeZone)}
            </div>
          </div>
          <div className="rel">
            {days >= 1 ? t('print.inDays', { n: days }) : t('print.inHours', { n: Math.max(1, hours) })}
          </div>
        </div>

        <AllergenChips product={product} />
      </div>

      <div className="sheet-footer">
        <NoPrinterBanner />
        <div className="print-row">
          <Stepper value={qty} onChange={setQty} max={20} label={t('print.quantity')} />
          <button className="btn btn-primary btn-lg" onClick={print}>
            <Printer size={21} strokeWidth={2.4} />
            {tp('print.button', qty)}
          </button>
        </div>
      </div>
    </>
  );
}

function AllergenChips({ product }: { product: Product }) {
  const { t, lang } = useT();
  const contains = Object.entries(product.allergens)
    .filter(([, v]) => v === 'contains')
    .map(([k]) => k as keyof typeof ALLERGEN_EMOJI);
  return (
    <div className="allergen-chips" aria-label={t('editor.allergens')}>
      {contains.length ? (
        contains.map((a) => (
          <span key={a} className="achip">
            <span aria-hidden>{ALLERGEN_EMOJI[a]}</span>
            {allergenName(a, lang)}
          </span>
        ))
      ) : (
        <span className="achip none">
          <Check size={14} /> {lang === 'tr' ? '14 alerjenden hiçbiri yok' : 'None of the 14 allergens'}
        </span>
      )}
    </div>
  );
}

function NoPrinterBanner() {
  const { t } = useT();
  const kind = usePrinter((s) => s.driverKind);
  if (kind) return null;
  return (
    <div className="banner">
      <TriangleExclamationPoint size={17} />
      {t('print.noPrinter')}
      <button
        className="btn btn-secondary btn-sm"
        onClick={() => {
          useUi.getState().set({ printSheet: null });
          useUi.getState().setTab('printer');
        }}
      >
        {t('print.connect')}
      </button>
    </div>
  );
}

/** The label rolling out of the printer, then the result. */
export function PrintingView({
  jobId,
  record,
  copies,
  reprint,
  onClose,
}: {
  jobId: string;
  record: LabelRecord;
  copies: number;
  reprint?: boolean;
  onClose: () => void;
}) {
  const { t, tp } = useT();
  const job = usePrinter((s) => s.jobs.find((j) => j.id === jobId));
  const driverKind = usePrinter((s) => s.driverKind);
  const [last, setLast] = useState<PrintJob | undefined>(job);
  useEffect(() => {
    if (job) setLast(job);
  }, [job]);
  const j = job ?? last;
  const state = j?.state ?? 'pending';
  const rolling = state === 'printing' || state === 'done';

  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (state !== 'done') return;
    const id = setTimeout(() => closeRef.current(), 1900);
    return () => clearTimeout(id);
  }, [state]);

  const led =
    state === 'done' || state === 'printing'
      ? '#86d65c'
      : state === 'failed'
        ? '#ff6b5e'
        : state === 'uncertain' || state === 'waiting'
          ? '#ffb547'
          : '#86d65c';

  return (
    <>
      <div className="sheet-body" style={{ paddingTop: 18 }}>
        <div className="printing">
          <div className="printer-wrap">
            <PrinterArt led={led} blinking={state === 'printing' || state === 'pending'} />
            <div className="slot-out" style={{ width: 196 }}>
              <motion.div
                initial={{ y: '-104%' }}
                animate={{ y: rolling ? '0%' : '-104%' }}
                transition={{ duration: rolling ? 0.95 : 0.3, ease: [0.25, 0.8, 0.25, 1] }}
                style={{ position: 'relative' }}
              >
                <LabelPreview record={record} width={180} reprint={reprint} />
                {copies > 1 && state === 'done' && (
                  <motion.span className="copies-badge" initial={{ scale: 0 }} animate={{ scale: 1 }}>
                    ×{copies}
                  </motion.span>
                )}
              </motion.div>
            </div>
          </div>

          <div className="print-state">
            <AnimatePresence mode="wait">
              <motion.div
                key={state}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
              >
                {state === 'done' ? (
                  <>
                    <div className="big">
                      <motion.span className="check" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', damping: 12 }}>
                        <Check size={18} strokeWidth={3.4} />
                      </motion.span>
                      {tp('print.done', copies)}
                    </div>
                    {driverKind === 'zebra' && j?.ms ? (
                      <div className="small">{t('print.seconds', { s: (j.ms / 1000).toFixed(1) })}</div>
                    ) : (
                      <span className="sim-chip">{t('printer.simulated')}</span>
                    )}
                  </>
                ) : state === 'printing' || state === 'pending' ? (
                  <div className="big" style={{ color: 'var(--text-2)' }}>
                    {t('print.printing')}
                  </div>
                ) : null}
              </motion.div>
            </AnimatePresence>
          </div>

          {state === 'waiting' && j?.reason && (
            <div className="notice warn">
              <TriangleExclamationPoint size={20} />
              <span>{t(`print.wait.${j.reason}`)}</span>
            </div>
          )}
          {state === 'failed' && (
            <div className="notice bad">
              <CircleExclamationPoint size={20} />
              <span>{t('print.failed')}</span>
            </div>
          )}
          {state === 'uncertain' && (
            <div className="notice warn">
              <TriangleExclamationPoint size={20} />
              <span>{t('print.uncertain')}</span>
            </div>
          )}
        </div>
      </div>

      {state !== 'pending' && state !== 'printing' && (
        <div className="sheet-footer">
          {state === 'done' && (
            <button className="btn btn-secondary btn-block" onClick={onClose}>
              {t('common.done')}
            </button>
          )}
          {state === 'waiting' && (
            <div style={{ display: 'grid', gap: 8 }}>
              {driverKind === 'demo' && (j?.reason === 'paperOut' || j?.reason === 'headOpen') && (
                <button className="btn btn-orange btn-block" onClick={() => usePrinter.getState().simulate('fix')}>
                  {t('printer.simFix')}
                </button>
              )}
              {j?.reason === 'noPrinter' && (
                <button className="btn btn-primary btn-block" onClick={() => void usePrinter.getState().useDemo()}>
                  {t('printer.useDemo')}
                </button>
              )}
              <button className="btn btn-secondary btn-block" onClick={onClose}>
                {t('print.leaveQueued')}
              </button>
            </div>
          )}
          {(state === 'failed' || state === 'uncertain') && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose}>
                {t('common.close')}
              </button>
              <button className="btn btn-primary" style={{ flex: 1.4 }} onClick={() => usePrinter.getState().retry(jobId)}>
                {state === 'failed' ? t('common.tryAgain') : t('detail.reprint')}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

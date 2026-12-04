import { AnimatePresence, motion } from 'motion/react';
import { CalendarDays, Check, ChevronDown, CircleExclamationPoint, Globe, Layers, Mic, PackageOpen, Printer, TriangleExclamationPoint, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { allergenName, ALLERGEN_EMOJI } from '../../domain/allergens';
import { createLabel, ExpiredIngredientError, labelView, mixPart, ownUseBy, productName, resolveUseBy, shortId } from '../../domain/labels';
import { openedAtFor } from '../../domain/openPacks';
import { shelfLifeText, STORAGE_ORDER } from '../../domain/shelfLife';
import { calendarDayDiff, endOfDay, fromWall, toWall } from '../../domain/time';
import { clock, dayMonth, weekdayShort } from '../../domain/format';
import type { AllergenId, LabelRecord, StorageKind } from '../../domain/types';
import { LABEL_SIZES } from '../../printing/labelSizes';
import { checkLabelFit } from '../../printing/renderLabel';
import { activeStaff, useApp } from '../../state/appStore';
import { usePrinter, type PrintJob } from '../../state/printerStore';
import { useUi, type PrintSheetState } from '../../state/uiStore';
import { StorageIcon } from '../components/bits';
import { LabelPreview } from '../components/LabelPreview';
import { PrinterArt } from '../components/PrinterArt';
import { CloseButton, Segmented, Sheet, Stepper, Thumb } from '../components/primitives';
import { AllergenFitNotice } from '../components/AllergenFitNotice';
import { inWorkspace, useCategory, useFontsReady, useNow, useSticky, useT, whenText } from '../hooks';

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

/** "2026-03-12" in the kitchen's time zone, for a date input. */
function isoDate(ms: number, tz: string): string {
  const w = toWall(ms, tz);
  return `${w.year}-${String(w.month).padStart(2, '0')}-${String(w.day).padStart(2, '0')}`;
}

/** "2026-03-12T09:30" in the kitchen's time zone, for a date-and-time input. */
function isoDateTime(ms: number, tz: string): string {
  const w = toWall(ms, tz);
  return `${isoDate(ms, tz)}T${String(w.hour).padStart(2, '0')}:${String(w.minute).padStart(2, '0')}`;
}

function fromIsoDateTime(v: string, tz: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v);
  return m ? fromWall({ year: +m[1], month: +m[2], day: +m[3], hour: +m[4], minute: +m[5], second: 0 }, tz) : null;
}

function fromIsoDate(v: string, tz: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? fromWall({ year: +m[1], month: +m[2], day: +m[3], hour: 12, minute: 0, second: 0 }, tz) : null;
}

function PrintSheetBody({ init, onClose }: { init: PrintSheetState; onClose: () => void }) {
  const { t, tp, lang } = useT();
  const product = useApp((s) => s.products.find((p) => p.id === init.productId));
  const cat = useCategory(product?.categoryId);
  const settings = useApp((s) => s.settings);
  const me = useApp(activeStaff);
  const labels = useApp((s) => s.labels);
  const fontsReady = useFontsReady();
  const now = useNow(15_000);
  const tz = settings.timeZone;

  const storages = useMemo(() => STORAGE_ORDER.filter((k) => product?.shelfLife[k]), [product]);
  const [storage, setStorage] = useState<StorageKind>(() =>
    init.storage && product?.shelfLife[init.storage] ? init.storage : (product?.defaultStorage ?? 'chilled'),
  );
  const [qty, setQty] = useState(init.quantity ?? 1);
  const [draftId] = useState(() => shortId(new Set(labels.map((l) => l.id))));
  const [jobId, setJobId] = useState<string | null>(null);
  const [printed, setPrinted] = useState<LabelRecord | null>(null);
  const [packDate, setPackDate] = useState<number | null>(null);
  /** Opened earlier than now; null: opened now. */
  const [openedChoice, setOpenedChoice] = useState<number | null>(null);
  const [mixIds, setMixIds] = useState<string[]>([]);
  const [mixOpen, setMixOpen] = useState(false);
  const [mixGone, setMixGone] = useState(false);

  const opened = storage === 'opened';
  const staff = me ?? { id: '-', initials: '··' };
  // Ingredients that are still in date. One that runs out while the sheet is open drops out.
  const mix = useMemo(
    () => (opened ? [] : mixIds.map((id) => labels.find((l) => l.id === id)).filter((l): l is LabelRecord => !!l && l.useBy > now)),
    [opened, mixIds, labels, now],
  );
  const pack = opened ? packDate : null;
  // An opened pack's date counts from when it was opened, never from later than now.
  const preppedAt = opened ? openedAtFor(openedChoice, now) : now;

  const draft = useMemo(() => {
    if (!product) return null;
    return {
      ...createLabel({ product, storage, preppedAt, staff, settings, quantity: qty, takenIds: new Set(), packDate: pack, mixFrom: mix }),
      id: draftId,
    };
  }, [product, storage, preppedAt, staff, settings, qty, draftId, pack, mix]);

  const fit = useMemo(
    () => (draft && fontsReady ? checkLabelFit(labelView(draft, tz), LABEL_SIZES[settings.labelSize]) : null),
    [draft, fontsReady, tz, settings.labelSize],
  );

  if (!product || !draft) return null;

  const limit = resolveUseBy(
    ownUseBy({ product, storage, preppedAt, settings }),
    pack != null ? endOfDay(pack, tz) : null,
    mix.map(mixPart),
  ).limit;
  const packPassed = pack != null && endOfDay(pack, tz) <= now;
  // Opened so long ago that its shelf life after opening has run out.
  const openPassed = opened && !packPassed && draft.useBy <= now;
  const cut = !!fit && !fit.ok;
  const blocked = cut || packPassed || openPassed;

  const print = () => {
    if (jobId || blocked) return; // one tap, one job
    let record: LabelRecord;
    try {
      record = {
        ...createLabel({
          product,
          storage,
          preppedAt: opened ? openedAtFor(openedChoice, Date.now()) : Date.now(),
          staff,
          settings,
          quantity: qty,
          takenIds: new Set(),
          packDate: pack,
          mixFrom: mix,
        }),
        id: draftId,
      };
    } catch (e) {
      if (e instanceof ExpiredIngredientError) {
        setMixIds((ids) => ids.filter((id) => id !== e.labelId));
        setMixGone(true);
        return;
      }
      throw e;
    }
    useApp.getState().addLabel(record);
    useApp.getState().bumpUsage(product.id);
    setPrinted(record);
    setJobId(usePrinter.getState().submit(record.id, qty, 'new'));
  };

  if (jobId && printed) {
    return <PrintingView jobId={jobId} record={printed} copies={qty} onClose={onClose} />;
  }

  const shelf = product.shelfLife[storage]!;
  const days = calendarDayDiff(now, draft.useBy, tz);
  const hours = Math.round((draft.useBy - now) / 3_600_000);

  return (
    <>
      <div className="sheet-head">
        <Thumb className="ps-emoji" emoji={product.emoji} photo={product.photo} color={cat?.color} />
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
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Globe size={12} />
              {t('print.english')}
            </span>
          </div>
        </div>

        {cut && <AllergenFitNotice record={draft} />}

        <div className="useby-line">
          <div style={{ minWidth: 0 }}>
            <div className="lbl">{draft.dateKind === 'bestBefore' ? t('print.bestBefore') : t('print.useBy')}</div>
            <div className="val">
              {weekdayShort(draft.useBy, lang, tz)} {dayMonth(draft.useBy, lang, tz)} · {clock(draft.useBy, tz)}
            </div>
            {limit.kind !== 'own' && (
              <div className="limit">
                {limit.kind === 'pack'
                  ? t('print.limitedByPack')
                  : t('print.limitedBy', { name: limit.part.productName, id: limit.part.id })}
              </div>
            )}
          </div>
          <div className={`rel${packPassed || openPassed ? ' bad' : ''}`}>
            {packPassed || openPassed ? '—' : days >= 1 ? tp('print.inDays', days) : tp('print.inHours', Math.max(1, hours))}
          </div>
        </div>

        {opened && <OpenedRow value={openedChoice} onChange={setOpenedChoice} />}
        {openPassed && (
          <div className="notice bad">
            <TriangleExclamationPoint size={20} />
            <span>{t('print.openedPassed', { when: whenText(preppedAt, now, lang, tz) })}</span>
          </div>
        )}
        {opened && <PackDateRow value={packDate} onChange={setPackDate} />}
        {packPassed && (
          <div className="notice bad">
            <TriangleExclamationPoint size={20} />
            <span>{t('print.packPassed')}</span>
          </div>
        )}

        {!opened && (
          <MixPicker
            department={product.department}
            excludeId={draftId}
            selected={mixIds}
            onChange={(ids) => {
              setMixIds(ids);
              setMixGone(false);
            }}
            open={mixOpen}
            setOpen={setMixOpen}
            now={now}
          />
        )}
        {mixGone && (
          <div className="notice warn">
            <TriangleExclamationPoint size={20} />
            <span>{t('print.mixGone')}</span>
          </div>
        )}

        <AllergenChips allergens={draft.allergens} />
      </div>

      <div className="sheet-footer">
        <NoPrinterBanner />
        <div className="print-row">
          <Stepper value={qty} onChange={setQty} max={20} label={t('print.quantity')} />
          <button className="btn btn-primary btn-lg" onClick={print} disabled={blocked}>
            <Printer size={21} strokeWidth={2.4} />
            {tp('print.button', qty)}
          </button>
        </div>
      </div>
    </>
  );
}

/** Opened packs: when it was opened. Earlier than now only, so the date can only come forward. */
function OpenedRow({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const { t, lang } = useT();
  const tz = useApp((s) => s.settings.timeZone);
  const now = useNow(30_000);
  return (
    <div className="pack-row">
      <PackageOpen size={20} color="var(--text-3)" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 750, fontSize: 14.5 }}>{t('print.openedAt')}</div>
        <div className="faint" style={{ fontSize: 12.5, fontWeight: 600 }}>
          {value != null ? whenText(value, now, lang, tz) : t('print.openedNow')}
        </div>
      </div>
      <label className="btn btn-secondary btn-sm date-btn">
        {value != null ? t('common.edit') : t('print.openedEarlier')}
        <input
          type="datetime-local"
          value={isoDateTime(value ?? now, tz)}
          max={isoDateTime(now, tz)}
          min={isoDateTime(now - 400 * 86_400_000, tz)}
          onChange={(e) => {
            const ms = fromIsoDateTime(e.target.value, tz);
            // Now, or a time still to come, is "opened now".
            onChange(ms == null || ms >= Date.now() - 60_000 ? null : ms);
          }}
          aria-label={t('print.openedAt')}
        />
      </label>
      {value != null && (
        <button className="icon-btn" onClick={() => onChange(null)} aria-label={t('common.clear')}>
          <X size={18} />
        </button>
      )}
    </div>
  );
}

/** Opened packs: the date printed on the pack, if staff want it to count. */
function PackDateRow({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const { t, lang } = useT();
  const tz = useApp((s) => s.settings.timeZone);
  const now = useNow(60_000);
  return (
    <div className="pack-row">
      <CalendarDays size={20} color="var(--text-3)" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 750, fontSize: 14.5 }}>{t('print.packDate')}</div>
        <div className="faint" style={{ fontSize: 12.5, fontWeight: 600 }}>
          {value != null ? `${weekdayShort(value, lang, tz)} ${dayMonth(value, lang, tz)}` : t('print.packDateHint')}
        </div>
      </div>
      <label className="btn btn-secondary btn-sm date-btn">
        {value != null ? t('common.edit') : t('print.packDateAdd')}
        <input
          type="date"
          value={value != null ? isoDate(value, tz) : ''}
          min={isoDate(now, tz)}
          onChange={(e) => onChange(fromIsoDate(e.target.value, tz))}
          aria-label={t('print.packDate')}
        />
      </label>
      {value != null && (
        <button className="icon-btn" onClick={() => onChange(null)} aria-label={t('common.clear')}>
          <X size={18} />
        </button>
      )}
    </div>
  );
}

/** Smart Mix: pick the labelled batches that went in. Expired ones can't be picked. */
function MixPicker({
  department,
  excludeId,
  selected,
  onChange,
  open,
  setOpen,
  now,
}: {
  department: LabelRecord['department'];
  excludeId: string;
  selected: string[];
  onChange: (ids: string[]) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
  now: number;
}) {
  const { t, tp, lang } = useT();
  const labels = useApp((s) => s.labels);
  const tz = useApp((s) => s.settings.timeZone);
  const candidates = useMemo(() => {
    const recent = labels.filter(
      (l) => inWorkspace(l, department) && l.id !== excludeId && l.status !== 'failed' && calendarDayDiff(l.useBy, now, tz) <= 1,
    );
    const fresh = recent.filter((l) => l.useBy > now).sort((a, b) => b.createdAt - a.createdAt);
    const gone = recent.filter((l) => l.useBy <= now).sort((a, b) => b.useBy - a.useBy);
    return [...fresh.slice(0, 30), ...gone.slice(0, 4)];
  }, [labels, department, excludeId, now, tz]);
  const chosen = selected.map((id) => labels.find((l) => l.id === id)).filter((l): l is LabelRecord => !!l);
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div className={`mix-box${open ? ' open' : ''}`}>
      <button className="mix-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Layers size={19} />
        <span style={{ flex: 1, textAlign: 'left' }}>
          <span style={{ display: 'block', fontWeight: 750 }}>{t('print.madeFrom')}</span>
          {!open && chosen.length === 0 && (
            <span className="faint" style={{ display: 'block', fontSize: 12.5, fontWeight: 600 }}>
              {t('print.mixAdd')}
            </span>
          )}
        </span>
        {chosen.length > 0 && <span className="tag ok">{tp('print.mixCount', chosen.length)}</span>}
        <ChevronDown size={18} style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} />
      </button>
      {!open && chosen.length > 0 && (
        <div className="mix-chips">
          {chosen.map((l) => (
            <span key={l.id} className="mix-chip">
              {l.emoji} {l.productName} <b>#{l.id}</b>
              <button onClick={() => toggle(l.id)} aria-label={t('common.delete')}>
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ overflow: 'hidden' }}
          >
            <div className="mix-hint">{t('print.madeFromHint')}</div>
            {candidates.length ? (
              <div className="mix-list">
                {candidates.map((l) => {
                  const expired = l.useBy <= now;
                  const on = selected.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      className={`mix-row${on ? ' on' : ''}${expired ? ' blocked' : ''}`}
                      disabled={expired}
                      onClick={() => toggle(l.id)}
                      title={expired ? t('print.mixBlocked') : undefined}
                    >
                      <span className="mix-check">{on && <Check size={14} strokeWidth={3.2} />}</span>
                      <span style={{ fontSize: 19 }}>{l.emoji}</span>
                      <span className="row-main">
                        <span className="row-title" style={{ display: 'block', fontSize: 14 }}>
                          {l.productNames?.[lang] ?? l.productName}
                        </span>
                        <span className="row-sub">
                          #{l.id} · {l.staffInitials}
                        </span>
                      </span>
                      {expired ? (
                        <span className="tag bad">{t('print.mixExpired')}</span>
                      ) : (
                        <span className="mix-ub">{whenText(l.useBy, now, lang, tz)}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mix-hint">{t('print.mixNone')}</div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AllergenChips({ allergens }: { allergens: AllergenId[] }) {
  const { t, lang } = useT();
  const contains = allergens;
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

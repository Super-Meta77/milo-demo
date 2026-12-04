import { motion } from 'motion/react';
import { ArrowLeftRight, Camera, ChefHat, Droplets, Martini, PackageOpen, Refrigerator, Snowflake, Sparkles, Trash } from 'lucide-react';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { productName } from '../../domain/labels';
import { shelfLifeShort } from '../../domain/shelfLife';
import type { Department, Lang, Product, StorageKind } from '../../domain/types';
import { usePrinter } from '../../state/printerStore';
import { useCategory, usePresenting, useT } from '../hooks';
import { photoThumb } from '../photos';
import { Thumb } from './primitives';

export function StorageIcon({ kind, size = 16 }: { kind: StorageKind; size?: number }) {
  if (kind === 'frozen') return <Snowflake size={size} color="var(--cyan)" />;
  if (kind === 'defrosted') return <Droplets size={size} color="var(--amber)" />;
  if (kind === 'opened') return <PackageOpen size={size} color="var(--orange)" />;
  return <Refrigerator size={size} color="var(--blue)" />;
}

/** "Stage 2 preview" and the like: only beside the presenter panel, whose roadmap explains them. */
export function PreviewBadge({ label }: { label: string }) {
  const presenting = usePresenting();
  if (!presenting) return null;
  return (
    <span className="preview-badge">
      <Sparkles size={11} />
      {label}
    </span>
  );
}

export function ProductTile({
  product,
  lang,
  onClick,
  count,
}: {
  product: Product;
  lang: Lang;
  onClick: () => void;
  count?: number;
}) {
  const cat = useCategory(product.categoryId);
  const shelf = product.shelfLife[product.defaultStorage];
  return (
    <motion.button
      className="tile"
      style={{ '--c': cat?.color ?? '#888' } as CSSProperties}
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
    >
      <Thumb className="tile-emoji" emoji={product.emoji} photo={product.photo} color={cat?.color} />
      <span className="tile-body">
        <span className="tile-name">{productName(product, lang)}</span>
        {shelf && (
          <span className="tile-meta">
            <StorageIcon kind={product.defaultStorage} size={12} />
            {shelfLifeShort(shelf, lang)}
            {product.shelfLife.frozen && product.defaultStorage !== 'frozen' && (
              <>
                <span style={{ opacity: 0.5 }}>·</span>
                <Snowflake size={11} color="var(--cyan)" />
              </>
            )}
          </span>
        )}
      </span>
      {count ? <span className="tile-count">{count}</span> : null}
    </motion.button>
  );
}

/** Kitchen or Bar. A manager taps it to switch. */
export function WorkspaceBadge({ ws, canSwitch, onSwitch }: { ws: Department; canSwitch: boolean; onSwitch?: () => void }) {
  const { t } = useT();
  const content = (
    <>
      <span className="ws-ic">{ws === 'bar' ? <Martini size={15} strokeWidth={2.4} /> : <ChefHat size={15} strokeWidth={2.4} />}</span>
      {t(`ws.${ws}`)}
      {canSwitch && <ArrowLeftRight size={13} strokeWidth={2.6} className="ws-swap" />}
    </>
  );
  return canSwitch ? (
    <button className="ws-badge" onClick={onSwitch} aria-label={t('ws.switchTo', { ws: t(ws === 'bar' ? 'ws.kitchen' : 'ws.bar') })}>
      {content}
    </button>
  ) : (
    <span className="ws-badge">{content}</span>
  );
}

/** Optional photo: pick or take one, shrink it, keep it on this phone. */
export function PhotoField({
  photo,
  onChange,
  preview,
  hint,
}: {
  photo?: string;
  onChange: (p: string | undefined) => void;
  preview: ReactNode;
  hint: string;
}) {
  const { t } = useT();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(false);
    try {
      onChange(await photoThumb(file));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div className="photo-field">
      {preview}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => input.current?.click()} disabled={busy}>
            <Camera size={16} />
            {busy ? t('photo.working') : photo ? t('photo.change') : t('photo.add')}
          </button>
          {photo && (
            <button className="btn btn-ghost btn-sm" onClick={() => onChange(undefined)}>
              <Trash size={15} />
              {t('photo.remove')}
            </button>
          )}
        </div>
        <div className="photo-hint">{error ? t('photo.error') : hint}</div>
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  );
}

/** Printer status at a glance, shown in the top bar. */
export function PrinterPill({ onClick, compact }: { onClick?: () => void; compact?: boolean }) {
  const { t } = useT();
  const conn = usePrinter((s) => s.conn);
  const condition = usePrinter((s) => s.condition);
  const kind = usePrinter((s) => s.driverKind);
  const busy = usePrinter((s) => s.jobs.some((j) => j.state === 'printing'));

  let cls = 'off';
  let text = t('printer.disconnected');
  if (conn === 'connecting' || conn === 'reconnecting') {
    cls = 'warn busy';
    text = t(conn === 'connecting' ? 'printer.connecting' : 'printer.reconnecting');
  } else if (conn === 'connected' && kind) {
    if (condition === 'paperOut') {
      cls = 'bad';
      text = t('printer.paperOut');
    } else if (condition === 'headOpen') {
      cls = 'warn';
      text = t('printer.headOpen');
    } else {
      cls = `ok${busy ? ' busy' : ''}`;
      text = busy ? t('print.printing') : t('printer.ready');
    }
  }
  return (
    <button className={`pstat ${cls}${compact ? ' compact' : ''}`} onClick={onClick} aria-label={`${t('printer.title')}: ${text}`}>
      <span className="dot" />
      {!compact && text}
    </button>
  );
}

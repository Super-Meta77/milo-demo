import { motion } from 'motion/react';
import { Snowflake, Refrigerator, Droplets } from 'lucide-react';
import type { CSSProperties } from 'react';
import { CATEGORY_BY_ID } from '../../data/categories';
import { productName } from '../../domain/labels';
import { shelfLifeShort } from '../../domain/shelfLife';
import type { Lang, Product, StorageKind } from '../../domain/types';
import { usePrinter } from '../../state/printerStore';
import { useT } from '../hooks';

export function StorageIcon({ kind, size = 16 }: { kind: StorageKind; size?: number }) {
  if (kind === 'frozen') return <Snowflake size={size} color="var(--cyan)" />;
  if (kind === 'defrosted') return <Droplets size={size} color="var(--amber)" />;
  return <Refrigerator size={size} color="var(--blue)" />;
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
  const cat = CATEGORY_BY_ID[product.categoryId];
  const shelf = product.shelfLife[product.defaultStorage];
  return (
    <motion.button
      className="tile"
      style={{ '--c': cat?.color ?? '#888' } as CSSProperties}
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
    >
      <span className="tile-emoji" aria-hidden>
        {product.emoji}
      </span>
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
      {count ? <span className="tile-count">{count}</span> : null}
    </motion.button>
  );
}

/** Printer status at a glance, shown in the top bar. */
export function PrinterPill({ onClick }: { onClick?: () => void }) {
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
    <button className={`pstat ${cls}`} onClick={onClick}>
      <span className="dot" />
      {text}
    </button>
  );
}

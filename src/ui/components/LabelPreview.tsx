import { useEffect, useMemo, useRef } from 'react';
import { labelView } from '../../domain/labels';
import type { LabelRecord, LabelSizeId } from '../../domain/types';
import { LABEL_SIZES } from '../../printing/labelSizes';
import { renderLabel } from '../../printing/renderLabel';
import { useApp } from '../../state/appStore';
import { useFontsReady } from '../hooks';

/**
 * The label exactly as the printer will print it: drawn at 8 dots per mm,
 * thresholded to black and white, then scaled up crisply for the screen.
 */
export function LabelPreview({
  record,
  width,
  reprint,
  sizeId,
  className = 'paper',
}: {
  record: LabelRecord;
  width: number;
  reprint?: boolean;
  sizeId?: LabelSizeId;
  className?: string;
}) {
  const lang = useApp((s) => s.settings.lang);
  const tz = useApp((s) => s.settings.timeZone);
  const settingsSize = useApp((s) => s.settings.labelSize);
  const size = LABEL_SIZES[sizeId ?? settingsSize];
  const ready = useFontsReady();
  const ref = useRef<HTMLCanvasElement>(null);
  const view = useMemo(() => labelView(record, lang, tz, { reprint }), [record, lang, tz, reprint]);

  useEffect(() => {
    if (!ready || !ref.current) return;
    const { canvas: src } = renderLabel(view, size);
    const dpr = window.devicePixelRatio || 1;
    const k = Math.max(1, Math.round((width * dpr) / size.widthDots));
    const c = ref.current;
    c.width = size.widthDots * k;
    c.height = size.heightDots * k;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, c.width, c.height);
  }, [view, size, width, ready]);

  const height = Math.round((width * size.heightDots) / size.widthDots);
  return (
    <div className={className} style={{ width, height }}>
      <canvas ref={ref} aria-label={`${view.title}, ${view.useByLabel} ${view.useByDay} ${view.useByDate}`} role="img" />
    </div>
  );
}

import type { LabelView } from '../domain/labels';
import { bitmapFromRgba, type LabelBitmap } from './bitmap';
import { LABEL_SIZES, SIZES_BY_AREA, type LabelSize } from './labelSizes';
import type { LabelSizeId } from '../domain/types';

/**
 * Draws a label at the printer's real resolution (8 dots per mm) and turns it
 * into black-and-white dots. The same function feeds the on-screen preview and
 * the printer, so the preview is exactly what comes out.
 *
 * Layout, top to bottom: product name, a band with the use-by weekday in a big
 * black block beside the date and the prep time, the allergens, then storage,
 * label code and initials. No branding: every dot is for the kitchen.
 */

export const LABEL_FONT = '"Barlow Condensed", "Arial Narrow", "Roboto Condensed", sans-serif';

let fontsReady: Promise<void> | null = null;
export function loadLabelFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  fontsReady ??= Promise.all(
    ['600', '700', '800'].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'AÇĞİÖŞÜ09')),
  ).then(() => undefined);
  return fontsReady;
}

/** The bits of a 2D context the layout uses (so tests can pass a fake). */
export type LabelCtx = Pick<
  CanvasRenderingContext2D,
  'font' | 'fillStyle' | 'textAlign' | 'textBaseline' | 'measureText' | 'fillText' | 'fillRect' | 'beginPath' | 'moveTo' | 'arcTo' | 'closePath' | 'fill'
>;

/** What the layout managed to fit. */
export interface LabelFit {
  /** False blocks printing: allergens must never be cut off. */
  ok: boolean;
  allergensCut: boolean;
  titleCut: boolean;
}

function setFont(ctx: LabelCtx, weight: number, px: number) {
  ctx.font = `${weight} ${px}px ${LABEL_FONT}`;
}

const width = (ctx: LabelCtx, s: string) => ctx.measureText(s).width;

function wrap(ctx: LabelCtx, text: string, firstWidth: number, lineWidth: number, sep: string): string[] {
  const parts = text.split(sep).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const part of parts) {
    const candidate = line ? `${line}${sep}${part}` : part;
    const limit = lines.length === 0 ? firstWidth : lineWidth;
    if (!line || width(ctx, candidate) <= limit) line = candidate;
    else {
      lines.push(line);
      line = part;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function ellipsize(ctx: LabelCtx, text: string, w: number): string {
  if (width(ctx, text) <= w) return text;
  let t = text;
  while (t.length > 1 && width(ctx, `${t}…`) > w) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

interface Fit {
  px: number;
  lines: string[];
  ok: boolean;
}

/** Largest size at which the text fits in the lines and height given. */
function fitText(
  ctx: LabelCtx,
  text: string,
  weight: number,
  maxPx: number,
  minPx: number,
  lineWidth: number,
  firstWidth: number,
  maxLines: number,
  maxHeight: number,
  lineRatio: number,
  sep = ' ',
): Fit {
  for (let px = Math.floor(maxPx); px >= minPx; px--) {
    setFont(ctx, weight, px);
    const lines = wrap(ctx, text, firstWidth, lineWidth, sep);
    const fitsWidth = lines.every((l, i) => width(ctx, l) <= (i === 0 ? firstWidth : lineWidth));
    if (lines.length <= maxLines && fitsWidth && lines.length * px * lineRatio <= maxHeight) return { px, lines, ok: true };
  }
  // Still too long at the smallest size: show what fits, ending in "…", and say so.
  setFont(ctx, weight, minPx);
  const room = Math.max(1, Math.min(maxLines, Math.floor(maxHeight / (minPx * lineRatio))));
  const all = wrap(ctx, text, firstWidth, lineWidth, sep);
  const lines = all.slice(0, room);
  if (all.length > room) lines[room - 1] = `${lines[room - 1]}${sep}${all.slice(room).join(sep)}`;
  return { px: minPx, lines: lines.map((l, i) => ellipsize(ctx, l, i === 0 ? firstWidth : lineWidth)), ok: false };
}

/** Shrink one line until it fits the width. */
function fitLine(ctx: LabelCtx, text: string, weight: number, maxPx: number, minPx: number, w: number): number {
  let px = Math.round(maxPx);
  setFont(ctx, weight, px);
  while (px > minPx && width(ctx, text) > w) setFont(ctx, weight, --px);
  return px;
}

function roundRect(ctx: LabelCtx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

export function drawLabel(ctx: LabelCtx, view: LabelView, size: LabelSize): LabelFit {
  const W = size.widthDots;
  const H = size.heightDots;
  const s = Math.min(W, H) / 240; // 1 on 30 mm labels, 1.67 on 50 mm
  const m = Math.round(9 * s);
  const inner = W - m * 2;
  const gap = Math.round(4 * s);
  const minPx = Math.max(11, Math.round(12 * s));
  const cap = 0.72; // cap height of Barlow Condensed, as a share of the font size

  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'alphabetic';

  // Footer: storage on the left; label code and initials on the right.
  const right = `${view.code}  ${view.staff}`;
  let fPx = Math.round(15 * s);
  for (;;) {
    setFont(ctx, 700, fPx);
    const lw = width(ctx, view.storage);
    setFont(ctx, 800, fPx);
    if (lw + width(ctx, right) + 8 * s <= inner || fPx <= 10) break;
    fPx--;
  }
  const footBase = H - m;
  ctx.textAlign = 'left';
  setFont(ctx, 700, fPx);
  ctx.fillText(view.storage, m, footBase);
  ctx.textAlign = 'right';
  setFont(ctx, 800, fPx);
  ctx.fillText(right, W - m, footBase);
  let bottom = footBase - Math.round(fPx * cap) - gap;
  ctx.fillRect(m, bottom - 2, inner, 2);
  bottom -= 2 + gap;

  // Allergens: the label inline, the values wrapped. Never cut short.
  let allergensCut = false;
  if (view.allergens) {
    const lbl = `${view.allergens.label}:`;
    const lblPx = Math.round(13 * s);
    setFont(ctx, 700, lblPx);
    const lblW = width(ctx, lbl) + Math.round(5 * s);
    const lineRatio = 1.08;
    const fit = fitText(ctx, view.allergens.value, 800, 17 * s, minPx, inner, inner - lblW, size.allergenLines, H * 0.36, lineRatio, ' · ');
    allergensCut = !fit.ok;
    const lineH = Math.round(fit.px * lineRatio);
    const firstBase = bottom - lineH * (fit.lines.length - 1);
    ctx.textAlign = 'left';
    setFont(ctx, 700, Math.min(lblPx, fit.px));
    ctx.fillText(lbl, m, firstBase);
    setFont(ctx, 800, fit.px);
    fit.lines.forEach((l, i) => ctx.fillText(l, i === 0 ? m + lblW : m, firstBase + i * lineH));
    bottom = firstBase - Math.round(fit.px * cap) - gap;
    ctx.fillRect(m, bottom - 2, inner, 2);
    bottom -= 2 + gap;
  }

  // Date band: the use-by weekday in a big black block, the date and prep time beside it.
  const bandH = Math.round(H * 0.3);
  const bandTop = bottom - bandH;
  const blockW = Math.round(bandH * 1.12);
  roundRect(ctx, m, bandTop, blockW, bandH, Math.round(8 * s));
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  const dPx = fitLine(ctx, view.day, 800, bandH * 0.68, 12, blockW - 10 * s);
  ctx.fillText(view.day, m + blockW / 2, bandTop + bandH / 2 + (dPx * cap) / 2);
  ctx.fillStyle = '#000';

  const x0 = m + blockW + Math.round(7 * s);
  const rw = W - m - x0;
  ctx.textAlign = 'left';
  const lPx = fitLine(ctx, view.dateLabel, 700, 13 * s, 9, rw);
  const base1 = bandTop + Math.round(lPx * cap);
  ctx.fillText(view.dateLabel, x0, base1);
  const prep = `${view.prepLabel} ${view.prepValue}`;
  const pPx = fitLine(ctx, prep, 700, 13 * s, 9, rw);
  const base3 = bandTop + bandH;
  ctx.fillText(prep, x0, base3);
  const when = `${view.date} ${view.time}`;
  const room = base3 - Math.round(pPx * cap) - base1 - 2 * gap;
  const wPx = fitLine(ctx, when, 800, Math.min(bandH * 0.44, room / cap), 10, rw);
  ctx.fillText(when, x0, base1 + gap + (room + wPx * cap) / 2);
  bottom = bandTop - gap - Math.round(2 * s);

  // Product name: as big as the space allows. A reprint tag takes the top-right corner.
  const top = m;
  let firstW = inner;
  if (view.reprint) {
    const tPx = Math.round(12 * s);
    setFont(ctx, 800, tPx);
    const tagW = width(ctx, view.reprint) + Math.round(10 * s);
    const tagH = Math.round(tPx * 1.35);
    roundRect(ctx, W - m - tagW, top - 1, tagW, tagH, Math.round(4 * s));
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(view.reprint, W - m - tagW / 2, top - 1 + tagH / 2 + (tPx * cap) / 2);
    ctx.fillStyle = '#000';
    firstW = inner - tagW - Math.round(6 * s);
  }
  const boxH = bottom - top;
  const lineRatio = 0.92;
  const fit = fitText(ctx, view.title, 800, Math.min(66 * s, boxH), Math.max(14, Math.round(15 * s)), inner, firstW, size.titleLines, boxH, lineRatio);
  const lineH = fit.px * lineRatio;
  const blockH = lineH * fit.lines.length;
  const y0 = top + Math.max(0, (boxH - blockH) / 2) + fit.px * 0.78;
  setFont(ctx, 800, fit.px);
  ctx.textAlign = 'left';
  fit.lines.forEach((l, i) => ctx.fillText(l, m - 1, y0 + i * lineH));

  return { ok: !allergensCut, allergensCut, titleCut: !fit.ok };
}

let probe: CanvasRenderingContext2D | null = null;

/** Lay the label out without keeping it, to check it fits before printing. */
export function checkLabelFit(view: LabelView, size: LabelSize): LabelFit {
  if (typeof document === 'undefined') return { ok: true, allergensCut: false, titleCut: false };
  if (!probe) {
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 400;
    probe = c.getContext('2d')!;
  }
  return drawLabel(probe, view, size);
}

/** The smallest label size the allergens fit on, bigger than the current one. */
export function suggestSize(view: LabelView, current: LabelSizeId, fits = checkLabelFit): LabelSizeId | null {
  const from = SIZES_BY_AREA.indexOf(current);
  for (const id of SIZES_BY_AREA.slice(from + 1)) if (fits(view, LABEL_SIZES[id]).ok) return id;
  return null;
}

export interface RenderedLabel {
  canvas: HTMLCanvasElement;
  bitmap: LabelBitmap;
  fit: LabelFit;
}

/** Render a label to a canvas of real printer dots, thresholded to pure black and white. */
export function renderLabel(view: LabelView, size: LabelSize): RenderedLabel {
  const canvas = document.createElement('canvas');
  canvas.width = size.widthDots;
  canvas.height = size.heightDots;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const fit = drawLabel(ctx, view, size);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const bitmap = bitmapFromRgba(img.data, canvas.width, canvas.height);
  // Show exactly the dots the printer will burn.
  const d = img.data;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const on = (bitmap.data[y * bitmap.bytesPerRow + (x >> 3)] & (0x80 >> (x & 7))) !== 0;
      const i = (y * canvas.width + x) * 4;
      const v = on ? 17 : 255;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, bitmap, fit };
}

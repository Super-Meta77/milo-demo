import type { LabelView } from '../domain/labels';
import { bitmapFromRgba, type LabelBitmap } from './bitmap';
import type { LabelSize } from './labelSizes';

/**
 * Draws a label at the printer's real resolution (8 dots per mm) and turns it
 * into black-and-white dots. The same function feeds the on-screen preview and
 * the printer, so the preview is exactly what comes out.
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

type Ctx = CanvasRenderingContext2D;

function setFont(ctx: Ctx, weight: number, px: number) {
  ctx.font = `${weight} ${px}px ${LABEL_FONT}`;
}

function wrapWords(ctx: Ctx, text: string, firstWidth: number, width: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    const limit = lines.length === 0 ? firstWidth : width;
    if (!line || ctx.measureText(candidate).width <= limit) line = candidate;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function ellipsize(ctx: Ctx, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

interface Fit {
  px: number;
  lines: string[];
}

function fitText(
  ctx: Ctx,
  text: string,
  weight: number,
  maxPx: number,
  minPx: number,
  width: number,
  maxLines: number,
  maxHeight: number,
  lineRatio: number,
  firstIndent = 0,
): Fit {
  for (let px = Math.floor(maxPx); px >= minPx; px--) {
    setFont(ctx, weight, px);
    const lines = wrapWords(ctx, text, width - firstIndent, width);
    const fitsWidth = lines.every((l, i) => ctx.measureText(l).width <= (i === 0 ? width - firstIndent : width));
    if (lines.length <= maxLines && fitsWidth && lines.length * px * lineRatio <= maxHeight) return { px, lines };
  }
  // Still too long at the smallest size: keep what fits and end with "…".
  setFont(ctx, weight, minPx);
  const all = wrapWords(ctx, text, width - firstIndent, width);
  const lines = all.slice(0, maxLines);
  if (all.length > maxLines) lines[maxLines - 1] = `${lines[maxLines - 1]} ${all[maxLines]}`;
  return { px: minPx, lines: lines.map((l, i) => ellipsize(ctx, l, i === 0 ? width - firstIndent : width)) };
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

export function drawLabel(ctx: Ctx, view: LabelView, size: LabelSize): void {
  const W = size.widthDots;
  const H = size.heightDots;
  const big = H >= 300;
  const mX = 12;
  const mY = 10;
  const inner = W - mX * 2;

  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'alphabetic';

  // Header: brand, reprint marker, label code.
  setFont(ctx, 700, 15);
  ctx.textAlign = 'left';
  ctx.fillText(view.brand, mX, mY + 13);
  ctx.textAlign = 'right';
  ctx.fillText(view.code, W - mX, mY + 13);
  if (view.reprint) {
    const codeW = ctx.measureText(view.code).width;
    const tagW = ctx.measureText(view.reprint).width + 10;
    const x = W - mX - codeW - 8 - tagW;
    roundRect(ctx, x, mY - 1, tagW, 18, 4);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(view.reprint, x + tagW / 2, mY + 13);
    ctx.fillStyle = '#000';
  }
  ctx.fillRect(mX, mY + 19, inner, 2);
  const top = mY + 25;

  // Footer: storage and who prepped it.
  const footerPx = big ? 19 : 17;
  setFont(ctx, 700, footerPx);
  const footerBase = H - mY + 1;
  ctx.textAlign = 'left';
  ctx.fillText(view.storage, mX, footerBase);
  ctx.textAlign = 'right';
  setFont(ctx, 800, footerPx);
  ctx.fillText(view.staff, W - mX, footerBase);
  let bottom = footerBase - footerPx - 3;

  // Allergens: label inline, values wrapped.
  if (view.allergens) {
    const label = `${view.allergens.label}:`;
    setFont(ctx, 600, big ? 16 : 15);
    const labelW = ctx.measureText(label).width + 6;
    const maxLines = size.allergenLines;
    const fit = fitText(ctx, view.allergens.value, 800, big ? 18 : 16, 12, inner, maxLines, 999, 1, labelW);
    const lineH = fit.px + 3;
    const blockTop = bottom - lineH * fit.lines.length;
    setFont(ctx, 600, Math.min(fit.px, big ? 16 : 15));
    ctx.textAlign = 'left';
    ctx.fillText(label, mX, blockTop + fit.px);
    setFont(ctx, 800, fit.px);
    fit.lines.forEach((l, i) => ctx.fillText(l, i === 0 ? mX + labelW : mX, blockTop + fit.px + i * lineH));
    ctx.fillRect(mX, blockTop - 4, inner, 2);
    bottom = blockTop - 8;
  } else {
    ctx.fillRect(mX, bottom - 1, inner, 2);
    bottom -= 7;
  }

  // Use-by bar: the most important line on the label, white on black.
  const ubH = Math.round(H * (big ? 0.19 : 0.2));
  const ubTop = bottom - ubH;
  roundRect(ctx, mX, ubTop, inner, ubH, 7);
  ctx.fillStyle = '#fff';
  const mid = ubTop + ubH / 2;
  setFont(ctx, 700, big ? 17 : 15);
  ctx.textAlign = 'left';
  const ubLabelX = mX + 9;
  ctx.fillText(view.useByLabel, ubLabelX, mid + 5);
  const ubLabelW = ctx.measureText(view.useByLabel).width;
  const dayPx = Math.round(ubH * 0.8);
  setFont(ctx, 800, dayPx);
  const dayX = ubLabelX + ubLabelW + 8;
  ctx.fillText(view.useByDay, dayX, mid + dayPx * 0.36);
  const dayW = ctx.measureText(view.useByDay).width;
  const dateSpace = W - mX - 9 - (dayX + dayW + 10);
  let datePx = Math.round(ubH * 0.56);
  setFont(ctx, 700, datePx);
  while (datePx > 12 && ctx.measureText(view.useByDate).width > dateSpace) setFont(ctx, 700, --datePx);
  ctx.textAlign = 'right';
  ctx.fillText(view.useByDate, W - mX - 9, mid + datePx * 0.36);
  ctx.fillStyle = '#000';
  bottom = ubTop - 6;

  // Prep row.
  const prepPx = big ? 21 : 19;
  setFont(ctx, 700, big ? 16 : 14);
  ctx.textAlign = 'left';
  ctx.fillText(view.prepLabel, mX, bottom - 2);
  setFont(ctx, 700, prepPx);
  ctx.textAlign = 'right';
  ctx.fillText(view.prepValue, W - mX, bottom - 2);
  bottom -= prepPx + 4;

  // Product name: as big as the space allows.
  const boxH = bottom - top;
  const fit = fitText(ctx, view.title, 800, Math.min(64, boxH), 16, inner, size.titleLines, boxH, 0.92);
  const lineH = fit.px * 0.92;
  const blockH = lineH * fit.lines.length;
  const y0 = top + Math.max(0, (boxH - blockH) / 2) + fit.px * 0.78;
  setFont(ctx, 800, fit.px);
  ctx.textAlign = 'left';
  fit.lines.forEach((l, i) => ctx.fillText(l, mX - 1, y0 + i * lineH));
}

export interface RenderedLabel {
  canvas: HTMLCanvasElement;
  bitmap: LabelBitmap;
}

/** Render a label to a canvas of real printer dots, thresholded to pure black and white. */
export function renderLabel(view: LabelView, size: LabelSize): RenderedLabel {
  const canvas = document.createElement('canvas');
  canvas.width = size.widthDots;
  canvas.height = size.heightDots;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  drawLabel(ctx, view, size);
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
  return { canvas, bitmap };
}

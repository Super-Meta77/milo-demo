/** A 1-bit label image: 1 = a black dot, packed 8 dots per byte, left to right. */
export interface LabelBitmap {
  width: number;
  height: number;
  bytesPerRow: number;
  data: Uint8Array;
}

export function emptyBitmap(width: number, height: number): LabelBitmap {
  const bytesPerRow = Math.ceil(width / 8);
  return { width, height, bytesPerRow, data: new Uint8Array(bytesPerRow * height) };
}

export function setDot(b: LabelBitmap, x: number, y: number): void {
  b.data[y * b.bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7);
}

export function getDot(b: LabelBitmap, x: number, y: number): boolean {
  return (b.data[y * b.bytesPerRow + (x >> 3)] & (0x80 >> (x & 7))) !== 0;
}

/**
 * Threshold RGBA pixels into printer dots. Thermal printers have no grey,
 * so the preview is thresholded too: what you see is what prints.
 */
export function bitmapFromRgba(rgba: Uint8ClampedArray, width: number, height: number, threshold = 150): LabelBitmap {
  const b = emptyBitmap(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const lum = rgba[i] * 0.299 + rgba[i + 1] * 0.587 + rgba[i + 2] * 0.114;
      const ink = 255 - (255 - lum) * (rgba[i + 3] / 255);
      if (ink < threshold) setDot(b, x, y);
    }
  }
  return b;
}

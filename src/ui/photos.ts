/**
 * Optional photos for products and people. A phone photo is several MB; Milo
 * keeps a small square thumbnail instead (about 20–30 KB), stored on the device
 * like the rest of the prototype's data, so screens stay fast.
 */

const SIZE = 200;
const MAX_BYTES = 30_000;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that picture'));
    img.src = src;
  });
}

function encode(c: HTMLCanvasElement, quality: number): string {
  const webp = c.toDataURL('image/webp', quality);
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', quality);
}

/** Size in bytes of the data behind a data URL. */
export function dataUrlBytes(url: string): number {
  return Math.round(((url.length - url.indexOf(',') - 1) * 3) / 4);
}

/** Centre-crop to a square, shrink, and compress until it's small. */
export async function photoThumb(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const c = document.createElement('canvas');
    c.width = SIZE;
    c.height = SIZE;
    const ctx = c.getContext('2d')!;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    let q = 0.82;
    let out = encode(c, q);
    while (dataUrlBytes(out) > MAX_BYTES && q > 0.42) {
      q -= 0.1;
      out = encode(c, q);
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

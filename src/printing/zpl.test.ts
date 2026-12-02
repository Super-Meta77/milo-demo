import { describe, expect, it } from 'vitest';
import { emptyBitmap, setDot } from './bitmap';
import { bitmapToZpl, compressBitmap, compressRow, decompress, uncompressedHexLength } from './zpl';

function hexRows(b: ReturnType<typeof emptyBitmap>): string[] {
  const rows: string[] = [];
  for (let y = 0; y < b.height; y++) {
    let s = '';
    for (let i = 0; i < b.bytesPerRow; i++) s += b.data[y * b.bytesPerRow + i].toString(16).toUpperCase().padStart(2, '0');
    rows.push(s);
  }
  return rows;
}

describe('ZPL compression', () => {
  it('encodes runs, blank tails and full tails', () => {
    expect(compressRow('0000')).toBe(',');
    expect(compressRow('FF000000')).toBe('FF,');
    expect(compressRow('AFFFFFFF')).toBe('A!');
    expect(compressRow('0' .repeat(5) + 'A' + '0'.repeat(10))).toBe('K0A,');
    expect(compressRow('1'.repeat(45) + '2')).toBe('hK12');
  });

  it('round-trips random label images exactly', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const [w, h] of [[320, 240], [400, 320], [323, 17]]) {
      const b = emptyBitmap(w, h);
      for (let y = 0; y < h; y++) {
        const kind = rand();
        for (let x = 0; x < w; x++) {
          if (kind < 0.3) continue; // blank row
          if (kind < 0.5 ? x > w * 0.4 : rand() < 0.2) setDot(b, x, y);
        }
      }
      expect(decompress(compressBitmap(b), b.bytesPerRow)).toEqual(hexRows(b));
    }
  });

  it('shrinks a typical label a lot', () => {
    const b = emptyBitmap(320, 240);
    for (let y = 40; y < 90; y++) for (let x = 20; x < 300; x++) if ((x >> 3) % 3) setDot(b, x, y);
    for (let y = 150; y < 200; y++) for (let x = 12; x < 308; x++) setDot(b, x, y);
    expect(compressBitmap(b).length).toBeLessThan(uncompressedHexLength(b) / 5);
  });

  it('wraps the image in one job with the copy count', () => {
    const zpl = bitmapToZpl(emptyBitmap(320, 240), 3);
    expect(zpl.startsWith('^XA')).toBe(true);
    expect(zpl).toContain('^PW320^LL240');
    expect(zpl).toContain('^GFA,9600,9600,40,');
    expect(zpl).toContain('^PQ3,0,1,Y');
    expect(zpl.endsWith('^XZ')).toBe(true);
  });
});

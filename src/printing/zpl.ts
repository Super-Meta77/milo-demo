import type { LabelBitmap } from './bitmap';

/**
 * Turns a label bitmap into one ZPL job for Zebra printers.
 * The image is sent with ZPL's built-in compression, which shrinks a typical
 * label from ~19 KB to a few KB: that matters over Bluetooth LE, where every
 * kilobyte adds waiting time at the pass.
 * Copies are printed by the printer itself (^PQ), so one tap is one job:
 * never three labels when you asked for one.
 */

const HEX = '0123456789ABCDEF';

function rowHex(b: LabelBitmap, y: number): string {
  let s = '';
  const start = y * b.bytesPerRow;
  for (let i = 0; i < b.bytesPerRow; i++) {
    const v = b.data[start + i];
    s += HEX[v >> 4] + HEX[v & 15];
  }
  return s;
}

/** ZPL repeat count: g..z = 20..400, G..Y = 1..19. */
function repeatCode(n: number): string {
  let out = '';
  while (n >= 400) {
    out += 'z';
    n -= 400;
  }
  if (n >= 20) {
    out += String.fromCharCode('g'.charCodeAt(0) + Math.floor(n / 20) - 1);
    n %= 20;
  }
  if (n > 0) out += String.fromCharCode('G'.charCodeAt(0) + n - 1);
  return out;
}

export function compressRow(hex: string): string {
  let end = hex.length;
  while (end > 0 && hex[end - 1] === '0') end--;
  let tail = end < hex.length ? ',' : '';
  if (!tail) {
    let f = hex.length;
    while (f > 0 && hex[f - 1] === 'F') f--;
    if (hex.length - f > 2) {
      end = f;
      tail = '!';
    }
  }
  let out = '';
  let i = 0;
  while (i < end) {
    const c = hex[i];
    let n = 1;
    while (i + n < end && hex[i + n] === c) n++;
    out += n >= 3 ? repeatCode(n) + c : c.repeat(n);
    i += n;
  }
  return out + tail;
}

export function compressBitmap(b: LabelBitmap): string {
  let out = '';
  let prev = '';
  for (let y = 0; y < b.height; y++) {
    const hex = rowHex(b, y);
    out += y > 0 && hex === prev ? ':' : compressRow(hex);
    prev = hex;
  }
  return out;
}

/** Decoder for the compression above (used by tests to prove the round trip). */
export function decompress(data: string, bytesPerRow: number): string[] {
  const width = bytesPerRow * 2;
  const rows: string[] = [];
  let row = '';
  let count = 0;
  const flush = () => {
    rows.push(row.padEnd(width, '0'));
    row = '';
  };
  for (const ch of data) {
    if (ch >= 'G' && ch <= 'Y') count += ch.charCodeAt(0) - 'G'.charCodeAt(0) + 1;
    else if (ch >= 'g' && ch <= 'z') count += (ch.charCodeAt(0) - 'g'.charCodeAt(0) + 1) * 20;
    else if (ch === ',') {
      row = row.padEnd(width, '0');
      flush();
    } else if (ch === '!') {
      row = row.padEnd(width, 'F');
      flush();
    } else if (ch === ':') {
      if (row) flush();
      rows.push(rows[rows.length - 1]);
    } else {
      row += ch.repeat(count || 1);
      count = 0;
      if (row.length >= width) flush();
    }
  }
  if (row) flush();
  return rows;
}

export function bitmapToZpl(b: LabelBitmap, copies: number): string {
  const total = b.bytesPerRow * b.height;
  const qty = Math.max(1, Math.min(99, Math.round(copies)));
  return (
    '^XA^MTD^MNY^CI28' +
    `^PW${b.width}^LL${b.height}^LH0,0` +
    `^FO0,0^GFA,${total},${total},${b.bytesPerRow},${compressBitmap(b)}^FS` +
    `^PQ${qty},0,1,Y^XZ`
  );
}

export function uncompressedHexLength(b: LabelBitmap): number {
  return b.bytesPerRow * b.height * 2;
}

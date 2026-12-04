import type { LabelSizeId } from '../domain/types';

/** 203 dpi thermal printers print 8 dots per millimetre. */
export const DOTS_PER_MM = 8;

export interface LabelSize {
  id: LabelSizeId;
  widthMm: number;
  heightMm: number;
  widthDots: number;
  heightDots: number;
  titleLines: number;
  allergenLines: number;
}

function size(id: LabelSizeId, w: number, h: number, titleLines: number, allergenLines: number): LabelSize {
  return { id, widthMm: w, heightMm: h, widthDots: w * DOTS_PER_MM, heightDots: h * DOTS_PER_MM, titleLines, allergenLines };
}

export const LABEL_SIZES: Record<LabelSizeId, LabelSize> = {
  '40x30': size('40x30', 40, 30, 2, 2),
  '30x30': size('30x30', 30, 30, 3, 3),
  '30x25': size('30x25', 30, 25, 2, 2),
  '50x50': size('50x50', 50, 50, 3, 4),
};

/** Settings order: the standard first, then the test sizes, then the big one. */
export const LABEL_SIZE_IDS: LabelSizeId[] = ['40x30', '30x30', '30x25', '50x50'];

/** Smallest to largest area, for "try a bigger label". */
export const SIZES_BY_AREA: LabelSizeId[] = ['30x25', '30x30', '40x30', '50x50'];

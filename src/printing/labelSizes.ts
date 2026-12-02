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
  '40x30': size('40x30', 40, 30, 2, 1),
  '40x40': size('40x40', 40, 40, 3, 2),
  '50x40': size('50x40', 50, 40, 2, 2),
};

export const LABEL_SIZE_IDS: LabelSizeId[] = ['40x30', '40x40', '50x40'];

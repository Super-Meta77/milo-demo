import { describe, expect, it } from 'vitest';
import { ALLERGENS, allergenName } from '../domain/allergens';
import type { LabelView } from '../domain/labels';
import type { LabelSizeId } from '../domain/types';
import { LABEL_SIZES, SIZES_BY_AREA } from './labelSizes';
import { drawLabel, suggestSize, type LabelCtx } from './renderLabel';

/**
 * A stand-in canvas: Barlow Condensed averages about half an em per capital,
 * so text is measured as 0.5 × font size per character. Drawing does nothing.
 */
function fakeCtx(): LabelCtx {
  const ctx = {
    font: '10px sans-serif',
    fillStyle: '#000',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    measureText(s: string) {
      const px = Number(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1] ?? 10);
      return { width: s.length * px * 0.5 } as TextMetrics;
    },
    fillText() {},
    fillRect() {},
    beginPath() {},
    moveTo() {},
    arcTo() {},
    closePath() {},
    fill() {},
  };
  return ctx as unknown as LabelCtx;
}

const fits = (v: LabelView, size: (typeof LABEL_SIZES)[LabelSizeId]) => drawLabel(fakeCtx(), v, size);

function view(allergens: string[], title = 'CHICKEN SALAD'): LabelView {
  return {
    code: '#K7TA',
    reprint: null,
    title,
    prepLabel: 'PREPPED',
    prepValue: '25 NOV 09:15',
    dateLabel: 'USE BY',
    day: 'FRI',
    date: '27 NOV',
    time: '09:15',
    allergens: { label: 'ALLERGENS', value: allergens.length ? allergens.join(' · ') : 'NONE' },
    storage: 'KEEP CHILLED',
    staff: 'BY AK',
  };
}

const ALL_14 = ALLERGENS.map((a) => allergenName(a, 'en').toUpperCase());

describe('label fit', () => {
  it('fits a normal label on the standard size', () => {
    expect(fits(view(['CELERY', 'EGGS', 'MUSTARD']), LABEL_SIZES['40x30'])).toMatchObject({ ok: true, allergensCut: false });
  });

  it('fits a label with no allergens on the smallest size', () => {
    expect(fits(view([]), LABEL_SIZES['30x25']).ok).toBe(true);
  });

  it('says when all 14 allergens would be cut off on a small label', () => {
    const r = fits(view(ALL_14), LABEL_SIZES['30x25']);
    expect(r.ok).toBe(false);
    expect(r.allergensCut).toBe(true);
  });

  it('suggests the smallest bigger size that fits, or none', () => {
    // The fewest allergens that no longer fit the smallest label.
    const n = ALL_14.findIndex((_, i) => !fits(view(ALL_14.slice(0, i + 1)), LABEL_SIZES['30x25']).ok) + 1;
    expect(n).toBeGreaterThan(0);
    const v = view(ALL_14.slice(0, n));
    const better = suggestSize(v, '30x25', fits);
    expect(better).not.toBeNull();
    const fitting = SIZES_BY_AREA.filter((id) => fits(v, LABEL_SIZES[id]).ok);
    expect(better).toBe(fitting[0]);
    // Nothing to suggest when it already fits on the biggest one, or nothing fits.
    expect(suggestSize(view([]), '50x50', fits)).toBeNull();
  });

  it('blocks exactly when allergens are cut, and fits more on bigger labels', () => {
    const most = (id: LabelSizeId) => {
      let n = 0;
      while (n < 14 && fits(view(ALL_14.slice(0, n + 1)), LABEL_SIZES[id]).ok) n++;
      return n;
    };
    for (const id of SIZES_BY_AREA) {
      for (let n = 0; n <= 14; n++) {
        const r = fits(view(ALL_14.slice(0, n)), LABEL_SIZES[id]);
        expect(r.ok).toBe(!r.allergensCut);
        expect(r.titleCut).toBe(false);
      }
    }
    expect(most('50x50')).toBeGreaterThan(most('30x25'));
  });
});

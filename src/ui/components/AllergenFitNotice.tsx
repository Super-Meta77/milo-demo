import { TriangleExclamationPoint } from 'lucide-react';
import { useMemo } from 'react';
import { labelView } from '../../domain/labels';
import type { LabelRecord } from '../../domain/types';
import { suggestSize } from '../../printing/renderLabel';
import { useApp } from '../../state/appStore';
import { useT } from '../hooks';

const mm = (id: string) => id.replace('x', ' × ');

/** Allergens would be cut off on this label size: say so, and offer a size they fit on. */
export function AllergenFitNotice({ record, reprint }: { record: LabelRecord; reprint?: boolean }) {
  const { t } = useT();
  const sizeId = useApp((s) => s.settings.labelSize);
  const tz = useApp((s) => s.settings.timeZone);
  const better = useMemo(() => suggestSize(labelView(record, tz, { reprint }), sizeId), [record, tz, sizeId, reprint]);
  return (
    <div className="notice bad fit-notice">
      <TriangleExclamationPoint size={20} />
      <div style={{ flex: 1 }}>
        <div>{t('print.allergensCut', { size: mm(sizeId) })}</div>
        {better ? (
          <button className="btn btn-secondary btn-sm" style={{ marginTop: 10 }} onClick={() => useApp.getState().updateSettings({ labelSize: better }, true)}>
            {t('print.useSize', { size: mm(better) })}
          </button>
        ) : (
          <div style={{ marginTop: 6 }}>{t('print.noSizeFits')}</div>
        )}
      </div>
    </div>
  );
}

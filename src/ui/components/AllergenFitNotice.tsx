import { TriangleExclamationPoint } from 'lucide-react';
import { useMemo } from 'react';
import { isManager } from '../../domain/access';
import { labelView } from '../../domain/labels';
import type { LabelRecord } from '../../domain/types';
import { suggestSize } from '../../printing/renderLabel';
import { activeStaff, useApp } from '../../state/appStore';
import { useT } from '../hooks';

const mm = (id: string) => id.replace('x', ' × ');

/**
 * Allergens would be cut off on this label size: say so, and name a size they fit on.
 * The size is a Label settings choice, so only a manager can switch it from here.
 */
export function AllergenFitNotice({ record, reprint }: { record: LabelRecord; reprint?: boolean }) {
  const { t } = useT();
  const sizeId = useApp((s) => s.settings.labelSize);
  const tz = useApp((s) => s.settings.timeZone);
  const manager = isManager(useApp(activeStaff));
  const better = useMemo(() => suggestSize(labelView(record, tz, { reprint }), sizeId), [record, tz, sizeId, reprint]);
  return (
    <div className="notice bad fit-notice">
      <TriangleExclamationPoint size={20} />
      <div style={{ flex: 1 }}>
        <div>{t('print.allergensCut', { size: mm(sizeId) })}</div>
        {better && manager ? (
          <button className="btn btn-secondary btn-sm" style={{ marginTop: 10 }} onClick={() => useApp.getState().updateSettings({ labelSize: better }, true)}>
            {t('print.useSize', { size: mm(better) })}
          </button>
        ) : better ? (
          <div style={{ marginTop: 6 }}>{t('print.askManagerSize', { size: mm(better) })}</div>
        ) : (
          <div style={{ marginTop: 6 }}>{t('print.noSizeFits')}</div>
        )}
      </div>
    </div>
  );
}

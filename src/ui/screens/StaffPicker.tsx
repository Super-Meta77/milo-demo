import { motion } from 'motion/react';
import { useApp } from '../../state/appStore';
import { useUi } from '../../state/uiStore';
import { Avatar, Emblem, Sheet } from '../components/primitives';
import { useT } from '../hooks';

function StaffGrid({ onPicked }: { onPicked: () => void }) {
  const staff = useApp((s) => s.staff);
  const activeId = useApp((s) => s.activeStaffId);
  const setActive = useApp((s) => s.setActiveStaff);
  return (
    <div className="staff-grid">
      {staff.map((p, i) => (
        <motion.button
          key={p.id}
          className={`staff-btn${p.id === activeId ? ' active' : ''}`}
          onClick={() => {
            setActive(p.id);
            onPicked();
          }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 * i }}
          whileTap={{ scale: 0.95 }}
        >
          <Avatar initials={p.initials} color={p.color} size="lg" />
          <span className="n">{p.name}</span>
        </motion.button>
      ))}
    </div>
  );
}

/** First thing on shift: who is labelling. Their initials go on every label. */
export function StaffGate() {
  const { t } = useT();
  const kitchen = useApp((s) => s.settings.kitchenName);
  return (
    <motion.div className="onb" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
        <Emblem />
        <div>
          <div className="eyebrow">{kitchen}</div>
          <div style={{ fontWeight: 750, color: 'var(--text-2)', fontSize: 13 }}>{t('app.tagline')}</div>
        </div>
      </div>
      <h1 className="h1" style={{ marginTop: 34 }}>
        {t('staff.title')}
      </h1>
      <p className="onb-body" style={{ marginTop: 6 }}>
        {t('staff.body')}
      </p>
      <StaffGrid onPicked={() => {}} />
    </motion.div>
  );
}

export function StaffSheet() {
  const { t } = useT();
  const open = useUi((s) => s.staffPickerOpen);
  const close = () => useUi.getState().set({ staffPickerOpen: false });
  return (
    <Sheet open={open} onClose={close} label={t('staff.title')}>
      <div className="sheet-body" style={{ paddingTop: 10 }}>
        <h2 className="h2">{t('staff.title')}</h2>
        <p className="muted" style={{ margin: '4px 0 0', fontSize: 14, fontWeight: 600 }}>
          {t('staff.body')}
        </p>
        <StaffGrid onPicked={close} />
      </div>
    </Sheet>
  );
}

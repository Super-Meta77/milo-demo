import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ChefHat, ChevronRight, Martini } from 'lucide-react';
import { useMemo, useState } from 'react';
import { firstName } from '../../data/demo';
import { checkPin, staffFor } from '../../domain/access';
import type { Department, Lang, Staff } from '../../domain/types';
import { useApp } from '../../state/appStore';
import { useUi } from '../../state/uiStore';
import { PinPad } from '../components/PinPad';
import { Avatar, Emblem, Segmented } from '../components/primitives';
import { useT } from '../hooks';

type Step = { kind: 'ws' } | { kind: 'who'; ws: Department } | { kind: 'pin'; ws: Department; staffId: string };

const slide = {
  initial: { opacity: 0, x: 26 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -26 },
  transition: { duration: 0.26, ease: [0.2, 0.7, 0.2, 1] as const },
};

/**
 * Start of a shift: pick Kitchen or Bar, tap your name, enter your PIN.
 * Each person sees only the workspaces their account allows.
 */
export function Login() {
  const [step, setStep] = useState<Step>({ kind: 'ws' });
  const setWorkspace = useApp((s) => s.setWorkspace);

  const pickWs = (ws: Department) => {
    setWorkspace(ws);
    setStep({ kind: 'who', ws });
  };

  return (
    <motion.div className="onb login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <AnimatePresence mode="wait">
        {step.kind === 'ws' && (
          <motion.div key="ws" {...slide} className="login-step">
            <ChooseWorkspace onPick={pickWs} />
          </motion.div>
        )}
        {step.kind === 'who' && (
          <motion.div key={`who-${step.ws}`} {...slide} className="login-step">
            <ChoosePerson ws={step.ws} onBack={() => setStep({ kind: 'ws' })} onPick={(id) => setStep({ kind: 'pin', ws: step.ws, staffId: id })} />
          </motion.div>
        )}
        {step.kind === 'pin' && (
          <motion.div key={`pin-${step.staffId}`} {...slide} className="login-step">
            <EnterPin ws={step.ws} staffId={step.staffId} onBack={() => setStep({ kind: 'who', ws: step.ws })} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ChooseWorkspace({ onPick }: { onPick: (ws: Department) => void }) {
  const { t, lang } = useT();
  const kitchen = useApp((s) => s.settings.kitchenName);
  const staff = useApp((s) => s.staff);
  const updateSettings = useApp((s) => s.updateSettings);

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
        <Emblem />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="login-venue">{kitchen}</div>
          <div className="faint" style={{ fontWeight: 650, fontSize: 13 }}>
            {t('app.tagline')}
          </div>
        </div>
        <Segmented<Lang>
          value={lang}
          onChange={(l) => updateSettings({ lang: l })}
          style={{ width: 104 }}
          options={[
            { value: 'en', label: 'EN' },
            { value: 'tr', label: 'TR' },
          ]}
        />
      </div>
      <h1 className="h1" style={{ marginTop: 28 }}>
        {t('login.title')}
      </h1>
      <p className="onb-body" style={{ marginTop: 6 }}>
        {t('login.body')}
      </p>
      <div className="ws-cards">
        {(['kitchen', 'bar'] as const).map((ws, i) => (
          <WorkspaceCard key={ws} ws={ws} people={staffFor(staff, ws)} delay={0.06 + i * 0.08} onClick={() => onPick(ws)} />
        ))}
      </div>
    </>
  );
}

function WorkspaceCard({ ws, people, delay, onClick }: { ws: Department; people: Staff[]; delay: number; onClick: () => void }) {
  const { t } = useT();
  return (
    <motion.button
      className={`ws-card ${ws}`}
      onClick={onClick}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', damping: 22 }}
      whileTap={{ scale: 0.97 }}
    >
      <span className="ws-art" aria-hidden>
        {ws === 'kitchen' ? (
          <>
            <i className="e1">🥗</i>
            <i className="e2">🔪</i>
            <i className="e3">🍲</i>
          </>
        ) : (
          <>
            <i className="e1">🍸</i>
            <i className="e2">🍋</i>
            <i className="e3">🥃</i>
          </>
        )}
      </span>
      <span className="ws-card-ic">{ws === 'kitchen' ? <ChefHat size={24} /> : <Martini size={24} />}</span>
      <span className="ws-card-t">{t(`ws.${ws}`)}</span>
      <span className="ws-card-s">{t(ws === 'kitchen' ? 'login.kitchenSub' : 'login.barSub')}</span>
      <span className="ws-card-foot">
        <span className="ws-faces">
          {people.slice(0, 4).map((p) => (
            <Avatar key={p.id} initials={p.initials} color={p.color} photo={p.photo} size="sm" />
          ))}
        </span>
        {t('kitchen.staffCount', { n: people.length })}
        <ChevronRight size={18} style={{ marginLeft: 'auto' }} />
      </span>
    </motion.button>
  );
}

function ChoosePerson({ ws, onBack, onPick }: { ws: Department; onBack: () => void; onPick: (id: string) => void }) {
  const { t } = useT();
  const staff = useApp((s) => s.staff);
  const people = useMemo(() => staffFor(staff, ws), [staff, ws]);
  return (
    <>
      <LoginTop ws={ws} onBack={onBack} />
      <h1 className="h1" style={{ marginTop: 22 }}>
        {t('login.who')}
      </h1>
      <p className="onb-body" style={{ marginTop: 6 }}>
        {t('login.whoBody')}
      </p>
      <div className="staff-grid">
        {people.map((p, i) => (
          <motion.button
            key={p.id}
            className="staff-btn"
            onClick={() => onPick(p.id)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.04 * i }}
            whileTap={{ scale: 0.95 }}
          >
            <Avatar initials={p.initials} color={p.color} photo={p.photo} size="lg" />
            <span className="n">{p.name}</span>
            {p.role === 'manager' && <span className="role-chip">{t('role.manager')}</span>}
          </motion.button>
        ))}
      </div>
    </>
  );
}

function EnterPin({ ws, staffId, onBack }: { ws: Department; staffId: string; onBack: () => void }) {
  const { t } = useT();
  const person = useApp((s) => s.staff.find((x) => x.id === staffId));
  if (!person) return null;
  const enter = (pin: string) => {
    if (!checkPin(person, pin)) return false;
    useUi.getState().resetForSession();
    useApp.getState().logIn(person.id, ws);
    return true;
  };
  return (
    <>
      <LoginTop ws={ws} onBack={onBack} />
      <div className="pin">
        <Avatar initials={person.initials} color={person.color} photo={person.photo} size="xl" />
        <h2 className="h1" style={{ marginTop: 14 }}>
          {t('login.hi', { name: firstName(person.name) })}
        </h2>
        <p>{t('login.enterPin')}</p>
        <PinPad onEnter={enter} hint={t('login.demoPin', { pin: person.pin })} wrongText={t('login.wrongPin')} />
      </div>
    </>
  );
}

function LoginTop({ ws, onBack }: { ws: Department; onBack: () => void }) {
  const { t } = useT();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <button className="icon-btn" onClick={onBack} aria-label={t('common.back')}>
        <ArrowLeft size={20} />
      </button>
      <span className="ws-badge">
        <span className="ws-ic">{ws === 'bar' ? <Martini size={15} strokeWidth={2.4} /> : <ChefHat size={15} strokeWidth={2.4} />}</span>
        {t(`ws.${ws}`)}
      </span>
    </div>
  );
}

import { AnimatePresence, motion } from 'motion/react';
import { Check, ChefHat, ChevronDown, Lock, Martini, Printer, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { firstName } from '../../data/demo';
import { workspacesFor } from '../../domain/access';
import type { Department } from '../../domain/types';
import { activeStaff, useApp } from '../../state/appStore';
import { usePrinter } from '../../state/printerStore';
import { useUi } from '../../state/uiStore';
import { openWhatsApp } from '../../support/chat';
import { Emblem } from '../components/primitives';
import { useT, useWorkspace } from '../hooks';
import { switchWorkspace } from '../screens/StaffPicker';

/** The WhatsApp glyph (Simple Icons, CC0): lucide has no brand icons. */
export function WhatsAppIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  );
}

/** printer tone for the dot: ok, busy, warn, bad or off. */
function usePrinterTone(): { tone: string; text: string } {
  const { t } = useT();
  const conn = usePrinter((s) => s.conn);
  const condition = usePrinter((s) => s.condition);
  const kind = usePrinter((s) => s.driverKind);
  const busy = usePrinter((s) => s.jobs.some((j) => j.state === 'printing'));
  const stuck = usePrinter((s) => s.jobs.some((j) => j.state === 'waiting' || j.state === 'failed' || j.state === 'uncertain'));
  if (!kind) return { tone: stuck ? 'bad' : 'off', text: t('printer.disconnected') };
  if (conn === 'connecting' || conn === 'reconnecting') return { tone: 'warn', text: t(conn === 'connecting' ? 'printer.connecting' : 'printer.reconnecting') };
  if (conn !== 'connected') return { tone: 'off', text: t('printer.disconnected') };
  if (condition === 'paperOut') return { tone: 'bad', text: t('printer.paperOut') };
  if (condition === 'headOpen') return { tone: 'warn', text: t('printer.headOpen') };
  if (stuck) return { tone: 'warn', text: t('printer.title') };
  return { tone: busy ? 'ok busy' : 'ok', text: busy ? t('print.printing') : t('printer.ready') };
}

/**
 * The same bar on every screen: where you are and who you are on the left
 * (tap it for Kitchen or Bar); printer, WhatsApp support and Settings on the right.
 */
export function TopBar() {
  const { t } = useT();
  const venue = useApp((s) => s.settings.kitchenName);
  const me = useApp(activeStaff);
  const ws = useWorkspace();
  const tab = useUi((s) => s.tab);
  const printerOpen = useUi((s) => s.tab === 'settings' && s.managePage === 'printer');
  const printer = usePrinterTone();
  const [menu, setMenu] = useState(false);

  return (
    <header className={`appbar${menu ? ' open' : ''}`}>
      <button className="appbar-who" onClick={() => setMenu(!menu)} aria-haspopup="menu" aria-expanded={menu}>
        <Emblem className="emblem sm" />
        <span className="appbar-t">
          <span className="k">{venue || 'Milo'}</span>
          <span className="d">
            {ws === 'bar' ? <Martini size={13} strokeWidth={2.4} /> : <ChefHat size={13} strokeWidth={2.4} />}
            {t(`ws.${ws}`)}
            {me && (
              <>
                <span className="sep">·</span>
                {firstName(me.name)}
              </>
            )}
          </span>
        </span>
        <ChevronDown size={16} strokeWidth={2.6} className="appbar-caret" />
      </button>
      <button
        className={`appbar-btn printer ${printer.tone}${printerOpen ? ' on' : ''}`}
        onClick={() => {
          setMenu(false);
          useUi.getState().openPrinter();
        }}
        aria-label={`${t('printer.title')}: ${printer.text}`}
        title={printer.text}
      >
        <Printer size={20} />
        <span className="dot" />
      </button>
      <button
        className="appbar-btn wa"
        onClick={() => {
          setMenu(false);
          openWhatsApp();
        }}
        aria-label={t('top.whatsapp')}
        title={t('top.whatsapp')}
      >
        <WhatsAppIcon size={21} />
      </button>
      <button
        className={`appbar-btn${tab === 'settings' && !printerOpen ? ' on' : ''}`}
        onClick={() => {
          setMenu(false);
          useUi.getState().setTab('settings');
        }}
        aria-label={t('tab.settings')}
        aria-current={tab === 'settings' ? 'page' : undefined}
        title={t('tab.settings')}
      >
        <Settings size={21} />
      </button>
      <AnimatePresence>{menu && <WorkspaceMenu onClose={() => setMenu(false)} />}</AnimatePresence>
    </header>
  );
}

/** Kitchen or Bar, under the venue name. Managers switch; staff see where they work. */
function WorkspaceMenu({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const me = useApp(activeStaff);
  const ws = useWorkspace();
  const allowed = me ? workspacesFor(me.role) : [ws];

  // Escape, or a tap anywhere else (the presenter panel beside the phone too), closes it.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const down = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('.ws-menu, .appbar-who')) onClose();
    };
    window.addEventListener('keydown', key);
    document.addEventListener('pointerdown', down);
    return () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', down);
    };
  }, [onClose]);

  const pick = (w: Department) => {
    switchWorkspace(w, t, t(`ws.${w}`));
    onClose();
  };

  return (
    <>
      <motion.div className="ws-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.div
        className="ws-menu"
        role="menu"
        initial={{ opacity: 0, y: -8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.97 }}
        transition={{ duration: 0.16, ease: [0.2, 0.7, 0.2, 1] }}
      >
        {(['kitchen', 'bar'] as const).map((w) => {
          const can = allowed.includes(w);
          return (
            <button
              key={w}
              role="menuitemradio"
              aria-checked={w === ws}
              className={`ws-item ${w}${w === ws ? ' on' : ''}`}
              disabled={!can}
              onClick={() => pick(w)}
            >
              <span className="ws-item-ic">{w === 'bar' ? <Martini size={18} /> : <ChefHat size={18} />}</span>
              <span className="ws-item-t">{t(`ws.${w}`)}</span>
              {w === ws ? <Check size={18} strokeWidth={2.8} className="ws-item-check" /> : !can ? <Lock size={15} /> : null}
            </button>
          );
        })}
        {allowed.length < 2 && <div className="ws-menu-note">{t('settings.workspaceLocked')}</div>}
      </motion.div>
    </>
  );
}

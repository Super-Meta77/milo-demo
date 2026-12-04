import { AnimatePresence, motion } from 'motion/react';
import { CircleCheck, History as HistoryIcon, House, Mic, Printer, TriangleExclamationPoint } from 'lucide-react';
import { useEffect, useMemo, type ReactNode } from 'react';
import { useApp } from '../../state/appStore';
import { usePrinter } from '../../state/printerStore';
import { useUi, type Tab } from '../../state/uiStore';
import { useNow, useT, useWsLabels } from '../hooks';
import { copies, expiringGroups } from '../labelGroups';
import { rememberedPrinter } from '../printerPref';
import { CategoryEditor, ManagerGate } from '../screens/Categories';
import { History } from '../screens/History';
import { Home } from '../screens/Home';
import { ProductEditor, StaffEditor } from '../screens/Kitchen';
import { Login } from '../screens/Login';
import { MorningBrief } from '../screens/MorningBrief';
import { Onboarding } from '../screens/Onboarding';
import { OpenPacksSheet } from '../screens/OpenPacks';
import { PrintSheet } from '../screens/PrintSheet';
import { Settings } from '../screens/Manage';
import { LabelDetail } from '../screens/Today';
import { Voice } from '../screens/Voice';
import { PrintWatcher } from './PrintWatcher';
import { TopBar } from './TopBar';

let reconnectTried = false;

export function AppShell() {
  const onboarded = useApp((s) => s.onboarded);
  const activeId = useApp((s) => s.activeStaffId);
  const tab = useUi((s) => s.tab);
  const homeTick = useUi((s) => s.homeTick);
  const voiceOpen = useUi((s) => s.voiceOpen);
  const briefOpen = useUi((s) => s.briefOpen);

  // The demo printer comes back by itself. A real Bluetooth printer needs a tap
  // (browsers only open the device picker from a user gesture).
  useEffect(() => {
    if (!onboarded || reconnectTried) return;
    reconnectTried = true;
    if (rememberedPrinter() === 'demo' && !usePrinter.getState().driverKind) void usePrinter.getState().useDemo();
  }, [onboarded]);

  return (
    <div className="app">
      {onboarded && activeId && (
        <>
          <TopBar />
          <motion.div
            // Every tap on Home starts it again from the top.
            key={tab === 'home' ? `home-${homeTick}` : tab}
            style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0.7, 0.2, 1] }}
          >
            {tab === 'home' && <Home />}
            {tab === 'history' && <History />}
            {tab === 'settings' && <Settings />}
          </motion.div>
          <TabBar />
          <AnimatePresence>{voiceOpen && <Voice key="voice" />}</AnimatePresence>
          <AnimatePresence>{briefOpen && <MorningBrief key="brief" />}</AnimatePresence>
          {/* Before the label sheet: a pack in the list opens its label on top. */}
          <OpenPacksSheet />
          <PrintSheet />
          <LabelDetail />
          <ProductEditor />
          <StaffEditor />
          {/* After the product editor: "New category" opens on top of it. */}
          <CategoryEditor />
          <ManagerGate />
          <PrintWatcher />
        </>
      )}
      <AnimatePresence>
        {!onboarded && <Onboarding key="onb" />}
        {onboarded && !activeId && <Login key="login" />}
      </AnimatePresence>
      <Toast />
    </div>
  );
}

/** Three things, always in the same place: Home, Voice, History. */
function TabBar() {
  const { t } = useT();
  const tab = useUi((s) => s.tab);
  const setTab = useUi((s) => s.setTab);
  const labels = useWsLabels();
  const tz = useApp((s) => s.settings.timeZone);
  const now = useNow(60_000);
  const due = useMemo(() => {
    const g = expiringGroups(labels, now, tz);
    return copies(g.expired) + copies(g.today);
  }, [labels, now, tz]);

  const item = (id: Tab, icon: ReactNode, label: string, badge?: ReactNode) => (
    <button className={`tab${tab === id ? ' active' : ''}`} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>
      <span className="ic">
        {icon}
        {badge}
      </span>
      {label}
    </button>
  );

  return (
    <nav className="tabbar">
      {item('home', <House size={24} />, t('tab.home'))}
      <button className="tab-mic" onClick={() => useUi.getState().set({ voiceOpen: true })} aria-label={t('tab.voice')}>
        <span className="mic">
          <Mic size={26} strokeWidth={2.4} />
        </span>
        {t('tab.voice')}
      </button>
      {item('history', <HistoryIcon size={24} />, t('tab.history'), due > 0 ? <span className="badge">{due > 99 ? '99+' : due}</span> : null)}
    </nav>
  );
}

function Toast() {
  const toast = useUi((s) => s.toast);
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          className={`toast ${toast.tone}`}
          initial={{ opacity: 0, y: -16, x: '-50%' }}
          animate={{ opacity: 1, y: 0, x: '-50%' }}
          exit={{ opacity: 0, y: -16, x: '-50%' }}
          role="status"
        >
          {toast.tone === 'warn' ? <TriangleExclamationPoint size={18} /> : toast.tone === 'busy' ? <Printer size={18} /> : <CircleCheck size={18} />}
          <span className="toast-t">{toast.text}</span>
          {toast.action && (
            <button
              className="toast-act"
              onClick={() => {
                toast.action!.run();
                useUi.getState().set({ toast: null });
              }}
            >
              {toast.action.label}
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

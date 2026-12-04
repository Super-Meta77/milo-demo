import { AnimatePresence, motion } from 'motion/react';
import { CalendarClock, CircleCheck, Mic, Printer, Settings, Tags, TriangleExclamationPoint } from 'lucide-react';
import { useEffect, useMemo, type ReactNode } from 'react';
import { useApp } from '../../state/appStore';
import { usePrinter } from '../../state/printerStore';
import { useUi, type Tab } from '../../state/uiStore';
import { useNow, useT, useWsLabels } from '../hooks';
import { copies, expiringGroups } from '../labelGroups';
import { rememberedPrinter } from '../printerPref';
import { CategoryEditor, ManagerGate } from '../screens/Categories';
import { Home } from '../screens/Home';
import { Kitchen, ProductEditor, StaffEditor } from '../screens/Kitchen';
import { MorningBrief } from '../screens/MorningBrief';
import { OpenPacksSheet } from '../screens/OpenPacks';
import { Onboarding } from '../screens/Onboarding';
import { PrinterScreen } from '../screens/PrinterScreen';
import { PrintSheet } from '../screens/PrintSheet';
import { Login } from '../screens/Login';
import { AccountSheet } from '../screens/StaffPicker';
import { SupportSheet } from '../screens/Support';
import { LabelDetail, Today } from '../screens/Today';
import { Voice } from '../screens/Voice';

let reconnectTried = false;

export function AppShell() {
  const onboarded = useApp((s) => s.onboarded);
  const activeId = useApp((s) => s.activeStaffId);
  const tab = useUi((s) => s.tab);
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
          <motion.div
            key={tab}
            style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0.7, 0.2, 1] }}
          >
            {tab === 'labels' && <Home />}
            {tab === 'today' && <Today />}
            {tab === 'printer' && <PrinterScreen />}
            {tab === 'manage' && <Kitchen />}
          </motion.div>
          <TabBar />
          <AnimatePresence>{voiceOpen && <Voice key="voice" />}</AnimatePresence>
          <AnimatePresence>{briefOpen && <MorningBrief key="brief" />}</AnimatePresence>
          {/* Before the label sheet: a pack in the list opens its label on top. */}
          <OpenPacksSheet />
          <PrintSheet />
          <LabelDetail />
          <AccountSheet />
          <ProductEditor />
          <StaffEditor />
          {/* After the product editor: "New category" opens on top of it. */}
          <CategoryEditor />
          <ManagerGate />
          {/* Last: it opens from the account sheet and from Manage. */}
          <SupportSheet />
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
  const printerTrouble = usePrinter(
    (s) => !!s.driverKind && (s.condition !== 'ready' || s.conn !== 'connected' || s.jobs.some((j) => j.state === 'waiting' || j.state === 'failed' || j.state === 'uncertain')),
  );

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
      {item('labels', <Tags size={23} />, t('tab.labels'))}
      {item('today', <CalendarClock size={23} />, t('tab.today'), due > 0 ? <span className="badge">{due > 99 ? '99+' : due}</span> : null)}
      <button className="tab-mic" onClick={() => useUi.getState().set({ voiceOpen: true })} aria-label={t('tab.voice')}>
        <span className="mic">
          <Mic size={26} strokeWidth={2.4} />
        </span>
        {t('tab.voice')}
      </button>
      {item(
        'printer',
        <Printer size={23} />,
        t('tab.printer'),
        printerTrouble ? <span className="badge" style={{ minWidth: 12, height: 12, padding: 0, top: -2, right: -4 }} /> : null,
      )}
      {item('manage', <Settings size={23} />, t('tab.manage'))}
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
          {toast.tone === 'warn' ? <TriangleExclamationPoint size={18} /> : <CircleCheck size={18} />}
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

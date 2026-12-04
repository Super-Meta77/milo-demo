import { motion } from 'motion/react';
import { ChefHat, Martini } from 'lucide-react';
import qrcode from 'qrcode-generator';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { firstName } from '../../data/demo';
import { workspacesFor } from '../../domain/access';
import type { Lang, Staff } from '../../domain/types';
import { useApp } from '../../state/appStore';
import { usePrinter } from '../../state/printerStore';
import { useUi } from '../../state/uiStore';
import { Avatar, Segmented } from '../components/primitives';
import { useT } from '../hooks';
import { PRINTER_TRICKS } from '../screens/PrinterScreen';

/** Smallest shrink before the panel scrolls instead: 15px text stays 12px. */
const MIN_ZOOM = 0.8;

/** The explainer beside the phone on a laptop or a projector. */
export function PresenterPanel() {
  const { t, lang } = useT();
  const updateSettings = useApp((s) => s.updateSettings);
  const demo = useApp((s) => s.demo && s.onboarded);
  const staff = useApp((s) => s.staff);
  const meId = useApp((s) => s.activeStaffId);
  // The demo printer can be made to misbehave from here, outside the phone, so staff never see it.
  const tricks = usePrinter((s) => s.driverKind === 'demo');
  const fault = usePrinter((s) => (s.conn !== 'connected' ? 'drop' : s.condition));

  const qr = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(window.location.href.split('#')[0]);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }, []);

  // Shrink the panel to the window's height, but not so far that it gets hard
  // to read: below that the panel scrolls instead. Re-measured when the
  // content changes (language, demo logins) or the window is resized.
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const fit = () => {
      el.style.zoom = '1';
      // 40px matches the phone's margin; 4px more absorbs rounding in shrunk text.
      const z = Math.min(1, Math.max(MIN_ZOOM, (window.innerHeight - 44) / el.offsetHeight));
      el.style.zoom = String(Math.floor(z * 1000) / 1000);
    };
    fit();
    window.addEventListener('resize', fit);
    void document.fonts?.ready.then(fit);
    return () => window.removeEventListener('resize', fit);
  }, [lang, demo, staff.length, tricks]);

  const stages = [
    { cls: 'now', name: t('panel.stage1'), note: t('panel.stage1Note') },
    { cls: 'preview', name: t('panel.stage2'), note: t('panel.stage2Note') },
    { cls: 'preview', name: t('panel.stage3'), note: t('panel.stage3Note') },
  ];

  return (
    <motion.aside
      className="panel"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <div className="panel-inner" ref={inner}>
        <div className="panel-top">
          <div className="panel-logo">
            <img src="/brand/logo.png" alt="Milo" />
          </div>
          <div className="panel-lang">
            <Segmented<Lang>
              value={lang}
              onChange={(l) => updateSettings({ lang: l })}
              options={[
                { value: 'en', label: 'English' },
                { value: 'tr', label: 'Türkçe' },
              ]}
            />
          </div>
        </div>
        <div className="panel-badge">{t('panel.badge')}</div>
        <h1 className="panel-title">{t('panel.title')}</h1>
        <div className="panel-tagline">{t('app.tagline')}</div>
        <p className="panel-body">{t('panel.body')}</p>

        <div className="panel-h">{t('panel.tryTitle')}</div>
        <ol className="panel-steps">
          {(['panel.try1', 'panel.try2', 'panel.try3', 'panel.try4'] as const).map((k, i) => (
            <li key={k}>
              <span className="num">{i + 1}</span>
              {t(k)}
            </li>
          ))}
        </ol>

        {demo && (
          <>
            <div className="panel-h">{t('panel.logins')}</div>
            <div className="panel-logins">
              {staff.map((s) => (
                <button key={s.id} className={`panel-login${s.id === meId ? ' on' : ''}`} onClick={() => quickLogIn(s)} title={s.name}>
                  <Avatar initials={s.initials} color={s.color} photo={s.photo} size="sm" />
                  <span className="pl-n">{firstName(s.name)}</span>
                  <span className="pl-ws">
                    {workspacesFor(s.role).map((w) => (w === 'bar' ? <Martini key={w} size={13} /> : <ChefHat key={w} size={13} />))}
                  </span>
                  <span className="pl-pin">{s.pin}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {tricks && (
          <>
            <div className="panel-h">{t('panel.printer')}</div>
            <div className="panel-tricks">
              {PRINTER_TRICKS.map((x) => (
                <button
                  key={x.what}
                  className={`panel-trick${x.what === 'fix' ? ' fix' : ''}${x.what === fault ? ' on' : ''}`}
                  onClick={() => usePrinter.getState().simulate(x.what)}
                  title={t(x.key)}
                >
                  {t(x.short)}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="panel-h">{t('panel.stages')}</div>
        <div className="panel-roadmap">
          {stages.map((s) => (
            <div key={s.name} className={`panel-stage ${s.cls}`}>
              <span className="stage-dot" />
              {s.name}
              <span className="tag">{s.note}</span>
            </div>
          ))}
        </div>

        <div className="panel-qr">
          <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
          <p>{t('panel.scan')}</p>
        </div>
        <p className="panel-note">{t('panel.note')}</p>
      </div>
    </motion.aside>
  );
}

/** Presenter shortcut: log in as anyone without typing their PIN. */
function quickLogIn(s: Staff) {
  const app = useApp.getState();
  const allowed = workspacesFor(s.role);
  const ws = allowed.includes(app.workspace) ? app.workspace : allowed[0];
  useUi.getState().resetForSession();
  app.logIn(s.id, ws);
}

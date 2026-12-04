import { useEffect, useState, type CSSProperties } from 'react';
import { useApp } from './state/appStore';
import { useMediaQuery } from './ui/hooks';
import { AppShell } from './ui/shell/AppShell';
import { DeviceFrame } from './ui/shell/DeviceFrame';
import { PresenterPanel } from './ui/shell/PresenterPanel';

export function App() {
  const desktop = useMediaQuery('(min-width: 900px) and (hover: hover)');
  const wide = useMediaQuery('(min-width: 1060px)');
  const lang = useApp((s) => s.settings.lang);
  const ws = useApp((s) => s.workspace);
  const height = useWindowHeight();

  useEffect(() => {
    document.documentElement.lang = lang === 'tr' ? 'tr' : 'en-GB';
  }, [lang]);

  // Phone browser chrome follows the workspace theme; the desktop stage stays dark.
  useEffect(() => {
    const color = desktop ? '#0A0C0B' : THEME_COLOR[ws];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
    document.body.style.background = color;
  }, [ws, desktop]);

  if (desktop) {
    return (
      <div className="stage" style={{ '--panel-zoom': Math.min(1, (height - 48) / 800) } as CSSProperties}>
        <div className="stage-inner">
          <DeviceFrame>
            <AppShell />
          </DeviceFrame>
          {wide && <PresenterPanel />}
        </div>
      </div>
    );
  }
  return (
    <div className="mobile" data-ws={ws}>
      <AppShell />
    </div>
  );
}

const THEME_COLOR = { kitchen: '#F4F6F1', bar: '#14110E' } as const;

function useWindowHeight(): number {
  const [h, setH] = useState(() => window.innerHeight);
  useEffect(() => {
    const on = () => setH(window.innerHeight);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return h;
}

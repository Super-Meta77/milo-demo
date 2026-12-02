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
  const height = useWindowHeight();

  useEffect(() => {
    document.documentElement.lang = lang === 'tr' ? 'tr' : 'en-GB';
  }, [lang]);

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
    <div className="mobile">
      <AppShell />
    </div>
  );
}

function useWindowHeight(): number {
  const [h, setH] = useState(() => window.innerHeight);
  useEffect(() => {
    const on = () => setH(window.innerHeight);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return h;
}

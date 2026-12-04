import { useEffect } from 'react';
import { useApp } from './state/appStore';
import { useMediaQuery, usePresenting } from './ui/hooks';
import { AppShell } from './ui/shell/AppShell';
import { DeviceFrame } from './ui/shell/DeviceFrame';
import { PresenterPanel } from './ui/shell/PresenterPanel';

export function App() {
  const desktop = useMediaQuery('(min-width: 900px) and (hover: hover)');
  const wide = usePresenting();
  const lang = useApp((s) => s.settings.lang);
  const ws = useApp((s) => s.workspace);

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
      <div className="stage">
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

// One bright look for both: the status bar matches the top bar.
const THEME_COLOR = { kitchen: '#F3F6F0', bar: '#F3F6F0' } as const;

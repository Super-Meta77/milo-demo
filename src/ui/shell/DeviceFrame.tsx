import { BatteryFull, Signal, Wifi } from 'lucide-react';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { clock } from '../../domain/format';
import { useApp } from '../../state/appStore';
import { useNow } from '../hooks';

const DEVICE_H = 868;

/** A phone around the app on large screens, scaled to fit the window. */
export function DeviceFrame({ children }: { children: ReactNode }) {
  const ws = useApp((s) => s.workspace);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(1, Math.max(0.6, (window.innerHeight - 40) / DEVICE_H)));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  return (
    <div className="device-holder" style={{ '--device-scale': scale } as CSSProperties}>
      <div className="device">
        <div className="device-screen framed" data-ws={ws}>
          <StatusBar />
          <div className="island" />
          {children}
          <div className="home-indicator" />
        </div>
      </div>
    </div>
  );
}

function StatusBar() {
  const now = useNow(10_000);
  const tz = useApp((s) => s.settings.timeZone);
  const time = clock(now, tz);
  return (
    <div className="statusbar">
      <span className="tabular">{time}</span>
      <span className="statusbar-icons">
        <Signal size={17} strokeWidth={2.6} />
        <Wifi size={17} strokeWidth={2.6} />
        <BatteryFull size={24} strokeWidth={1.8} />
      </span>
    </div>
  );
}

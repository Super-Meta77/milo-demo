import { motion, useAnimationControls } from 'motion/react';
import { Delete } from 'lucide-react';
import { useState } from 'react';
import { useT } from '../hooks';

/**
 * Four big dots and a phone-style keypad. Calls onEnter with the full PIN;
 * if that returns false, the dots shake and clear.
 */
export function PinPad({ onEnter, hint, wrongText }: { onEnter: (pin: string) => boolean; hint?: string; wrongText: string }) {
  const { t } = useT();
  const [entry, setEntry] = useState('');
  const [wrong, setWrong] = useState(false);
  const shake = useAnimationControls();

  const press = (d: string) => {
    if (entry.length >= 4) return;
    const next = entry + d;
    setWrong(false);
    setEntry(next);
    if (next.length === 4) {
      setTimeout(() => {
        if (onEnter(next)) return;
        setWrong(true);
        void shake.start({ x: [0, -14, 12, -8, 6, 0], transition: { duration: 0.42 } });
        setTimeout(() => setEntry(''), 420);
      }, 120);
    }
  };

  return (
    <>
      <motion.div className="pin-dots" animate={shake}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`pin-dot${i < entry.length ? ' on' : ''}${wrong ? ' bad' : ''}`} />
        ))}
      </motion.div>
      <div className={`pin-msg${wrong ? ' bad' : ''}`}>{wrong ? wrongText : (hint ?? '')}</div>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} className="key" onClick={() => press(d)}>
            {d}
          </button>
        ))}
        <span className="key blank" />
        <button className="key" onClick={() => press('0')}>
          0
        </button>
        <button className="key fn" onClick={() => setEntry(entry.slice(0, -1))} aria-label={t('common.delete')}>
          <Delete size={26} />
        </button>
      </div>
    </>
  );
}

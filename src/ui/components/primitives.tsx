import { AnimatePresence, motion, useDragControls } from 'motion/react';
import { Minus, Plus, X } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';

export function Sheet({
  open,
  onClose,
  full,
  children,
  label,
}: {
  open: boolean;
  onClose: () => void;
  full?: boolean;
  children: ReactNode;
  label?: string;
}) {
  const drag = useDragControls();
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="backdrop"
            className="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
          />
          <motion.div
            key="sheet"
            role="dialog"
            aria-label={label}
            className={`sheet${full ? ' full' : ''}`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 34, stiffness: 360, mass: 0.9 }}
            drag="y"
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 700) onClose();
            }}
          >
            <div
              style={{ touchAction: 'none', cursor: 'grab', paddingBottom: 2 }}
              onPointerDown={(e) => drag.start(e)}
            >
              <div className="sheet-handle" />
            </div>
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

export function CloseButton({ onClick, label = 'Close' }: { onClick: () => void; label?: string }) {
  return (
    <button className="icon-btn" onClick={onClick} aria-label={label}>
      <X size={20} />
    </button>
  );
}

export function Stepper({
  value,
  onChange,
  min = 1,
  max = 20,
  small,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  small?: boolean;
  label?: string;
}) {
  return (
    <div className={`stepper${small ? ' sm' : ''}`} role="group" aria-label={label}>
      <button onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="−">
        <Minus size={small ? 18 : 22} strokeWidth={2.6} />
      </button>
      <div className="val" aria-live="polite">
        {value}
      </div>
      <button onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="+">
        <Plus size={small ? 18 : 22} strokeWidth={2.6} />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  tall,
  style,
}: {
  value: T;
  options: { value: T; label: ReactNode; sub?: ReactNode }[];
  onChange: (v: T) => void;
  tall?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div className={`seg${tall ? ' seg-tall' : ''}`} role="tablist" style={style}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          className={o.value === value ? 'active' : ''}
          onClick={() => onChange(o.value)}
        >
          {tall ? <span className="top">{o.label}</span> : o.label}
          {o.sub != null && <span className="sub">{o.sub}</span>}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`switch${on ? ' on' : ''}`}
      onClick={() => onChange(!on)}
    />
  );
}

export function Avatar({
  initials,
  color,
  size,
  photo,
}: {
  initials: string;
  color: string;
  size?: 'sm' | 'lg' | 'xl';
  photo?: string;
}) {
  return (
    <span className={`avatar${size ? ` ${size}` : ''}${photo ? ' has-photo' : ''}`} style={{ '--c': color } as CSSProperties}>
      {photo ? <img src={photo} alt="" /> : initials}
    </span>
  );
}

/** A product's photo when it has one, otherwise its emoji on the category colour. */
export function Thumb({
  emoji,
  photo,
  color,
  className = 'row-emoji',
  style,
}: {
  emoji: string;
  photo?: string;
  color?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span className={`${className}${photo ? ' has-photo' : ''}`} style={{ '--c': color ?? '#888', ...style } as CSSProperties} aria-hidden>
      {photo ? <img src={photo} alt="" /> : emoji}
    </span>
  );
}

export function Emblem({ className = 'emblem' }: { className?: string }) {
  return (
    <span className={className}>
      <img src="/brand/emblem.png" alt="Milo" />
    </span>
  );
}

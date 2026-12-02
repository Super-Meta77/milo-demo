/** A compact desktop label printer, drawn so the label can roll out of its slot. */
export function PrinterArt({ led = '#86d65c', blinking = false }: { led?: string; blinking?: boolean }) {
  return (
    <svg viewBox="0 0 240 140" width="100%" role="img" aria-label="Label printer" style={{ display: 'block' }}>
      <defs>
        <linearGradient id="pa-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f3531" />
          <stop offset="1" stopColor="#141715" />
        </linearGradient>
        <linearGradient id="pa-lid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a524d" />
          <stop offset="1" stopColor="#262b28" />
        </linearGradient>
        <radialGradient id="pa-shine" cx="0.3" cy="0" r="0.9">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <filter id="pa-glow" x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <ellipse cx="120" cy="132" rx="98" ry="7" fill="#000" opacity="0.5" />
      <rect x="18" y="26" width="204" height="102" rx="28" fill="url(#pa-body)" />
      <path d="M18 74 V54 a30 30 0 0 1 30 -30 H192 a30 30 0 0 1 30 30 V74 Z" fill="url(#pa-lid)" />
      <path d="M18 74 V54 a30 30 0 0 1 30 -30 H192 a30 30 0 0 1 30 30 V74 Z" fill="url(#pa-shine)" />
      <rect x="18" y="73" width="204" height="2" fill="#0a0c0b" opacity="0.8" />
      <rect x="30" y="86" width="180" height="30" rx="12" fill="#0d100e" />
      <text x="46" y="106" fontFamily="Plus Jakarta Sans Variable, sans-serif" fontSize="12" fontWeight="800" fill="#6f7a73" letterSpacing="1.5">
        MILO
      </text>
      <rect x="160" y="93" width="38" height="16" rx="7" fill="#262b28" />
      <circle cx="190" cy="50" r="7" fill={led} filter="url(#pa-glow)" opacity="0.9">
        {blinking && <animate attributeName="opacity" values="0.9;0.25;0.9" dur="0.8s" repeatCount="indefinite" />}
      </circle>
      <circle cx="190" cy="50" r="4" fill={led}>
        {blinking && <animate attributeName="opacity" values="1;0.4;1" dur="0.8s" repeatCount="indefinite" />}
      </circle>
      <rect x="56" y="124" width="128" height="5" rx="2.5" fill="#030403" />
    </svg>
  );
}

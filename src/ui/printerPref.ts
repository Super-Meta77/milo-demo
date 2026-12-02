import type { DriverKind } from '../printing/drivers/types';

const KEY = 'milo-printer';

/** Remember which printer the device used, so the demo printer reconnects on its own. */
export function rememberPrinter(kind: DriverKind | null): void {
  try {
    if (kind) localStorage.setItem(KEY, kind);
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: nothing to remember.
  }
}

export function rememberedPrinter(): DriverKind | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'demo' || v === 'zebra' ? v : null;
  } catch {
    return null;
  }
}

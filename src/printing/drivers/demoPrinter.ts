import type { LabelBitmap } from '../bitmap';
import type { PrinterCondition, PrinterDriver } from './types';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * A pretend Zebra for demos without hardware. It behaves like the real one:
 * it takes a moment to connect, prints at roughly the real speed, and can be
 * told to run out of labels or have its lid open, so the error handling can
 * be shown off.
 */
export class DemoPrinter implements PrinterDriver {
  readonly kind = 'demo' as const;
  readonly name = 'Demo printer';
  readonly model = 'Zebra ZD411d (simulated)';
  private connected = false;
  private fault: PrinterCondition = 'ready';
  private disconnectCb: () => void = () => {};

  isConnected() {
    return this.connected;
  }

  async connect() {
    await wait(650);
    this.connected = true;
  }

  async disconnect() {
    this.connected = false;
  }

  /** Demo controls. */
  setFault(f: PrinterCondition) {
    this.fault = f;
  }

  simulateDrop() {
    this.connected = false;
    this.disconnectCb();
  }

  async condition(): Promise<PrinterCondition> {
    await wait(60);
    return this.fault;
  }

  async print(_bitmap: LabelBitmap, copies: number) {
    // ~152 mm/s print speed plus feed: about a quarter of a second per small label.
    await wait(260 + 240 * Math.min(copies, 10));
  }

  onDisconnect(cb: () => void) {
    this.disconnectCb = cb;
  }
}

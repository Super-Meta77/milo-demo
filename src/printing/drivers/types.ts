import type { LabelBitmap } from '../bitmap';

export type PrinterCondition = 'ready' | 'paperOut' | 'headOpen' | 'paused' | 'unknown';

export type DriverKind = 'demo' | 'zebra';

export interface PrinterDriver {
  readonly kind: DriverKind;
  readonly name: string;
  readonly model: string;
  isConnected(): boolean;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  /** Ask the printer how it is (paper, lid). */
  condition(): Promise<PrinterCondition>;
  /** Send one job. Copies are printed by the printer, not by re-sending. */
  print(bitmap: LabelBitmap, copies: number): Promise<void>;
  onDisconnect(cb: () => void): void;
}

/**
 * A print failure, and whether any of the job reached the printer.
 * If some of it did, the label may or may not have printed: Milo must not
 * send it again automatically, or one label can become three.
 */
export class PrintError extends Error {
  constructor(
    message: string,
    readonly reachedPrinter: boolean,
  ) {
    super(message);
  }
}

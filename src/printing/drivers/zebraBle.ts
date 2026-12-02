import type { LabelBitmap } from '../bitmap';
import { bitmapToZpl } from '../zpl';
import { PrintError, type PrinterCondition, type PrinterDriver } from './types';

/**
 * Real printing to a Zebra Link-OS printer (e.g. ZD411d, Bluetooth LE model)
 * straight from the browser, using Web Bluetooth.
 *
 * Works in Chrome on Android and on desktop. iPhone browsers do not offer
 * Web Bluetooth, so iPhones use the demo printer here (the native Milo app
 * prints from iPhone).
 *
 * UUIDs are Zebra's "Zebra Parser Service" for BLE. To verify against the
 * actual printer in week 1, along with chunk size and status parsing.
 */
export const ZEBRA_PARSER_SERVICE = '38eb4a80-c570-11e3-9507-0002a5d5c51b';
const TO_PRINTER = '38eb4a82-c570-11e3-9507-0002a5d5c51b';
const FROM_PRINTER = '38eb4a81-c570-11e3-9507-0002a5d5c51b';

const CHUNK = 180;

export function webBluetoothAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator && !!navigator.bluetooth;
}

/** Parse the ERRORS line of a ~HQES reply. Flags: 1 = paper out, 4 = head open. */
export function parseHostStatus(reply: string): PrinterCondition {
  const m = /ERRORS:\s*(\d)\s+([0-9A-F]{8})\s+([0-9A-F]{8})/i.exec(reply);
  if (!m) return 'unknown';
  if (m[1] === '0') return 'ready';
  const flags = parseInt(m[3], 16);
  if (flags & 0x1) return 'paperOut';
  if (flags & 0x4) return 'headOpen';
  return 'paused';
}

export class ZebraBlePrinter implements PrinterDriver {
  readonly kind = 'zebra' as const;
  readonly model = 'Zebra (Bluetooth LE)';
  private device: BluetoothDevice | null = null;
  private tx: BluetoothRemoteGATTCharacteristic | null = null;
  private rxBuffer = '';
  private disconnectCb: () => void = () => {};
  private busy = false;

  get name() {
    return this.device?.name || 'Zebra printer';
  }

  isConnected() {
    return !!this.device?.gatt?.connected && !!this.tx;
  }

  /** Must be called from a tap: the browser shows its device picker. */
  async choose(): Promise<void> {
    if (!webBluetoothAvailable()) throw new Error('Web Bluetooth is not available in this browser');
    this.device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [ZEBRA_PARSER_SERVICE],
    });
    this.device.addEventListener('gattserverdisconnected', () => {
      this.tx = null;
      this.disconnectCb();
    });
  }

  async connect(): Promise<void> {
    if (!this.device) await this.choose();
    const server = await this.device!.gatt!.connect();
    const service = await server.getPrimaryService(ZEBRA_PARSER_SERVICE);
    this.tx = await service.getCharacteristic(TO_PRINTER);
    try {
      const rx = await service.getCharacteristic(FROM_PRINTER);
      rx.addEventListener('characteristicvaluechanged', (e) => {
        const v = (e.target as BluetoothRemoteGATTCharacteristic).value;
        if (v) this.rxBuffer += new TextDecoder().decode(v);
      });
      await rx.startNotifications();
    } catch {
      // Status replies are a bonus; printing works without them.
    }
  }

  async disconnect(): Promise<void> {
    this.device?.gatt?.disconnect();
    this.tx = null;
  }

  private async send(text: string): Promise<number> {
    if (!this.tx) throw new PrintError('Printer not connected', false);
    const bytes = new TextEncoder().encode(text);
    const noResponse = this.tx.properties.writeWithoutResponse;
    let sent = 0;
    try {
      for (let i = 0; i < bytes.length; i += CHUNK) {
        const chunk = bytes.slice(i, i + CHUNK);
        if (noResponse) await this.tx.writeValueWithoutResponse(chunk);
        else await this.tx.writeValueWithResponse(chunk);
        sent += chunk.length;
      }
    } catch (e) {
      throw new PrintError(e instanceof Error ? e.message : 'Bluetooth write failed', sent > 0);
    }
    return sent;
  }

  async condition(): Promise<PrinterCondition> {
    if (!this.isConnected() || this.busy) return 'unknown';
    this.rxBuffer = '';
    await this.send('~HQES\r\n');
    const deadline = Date.now() + 1200;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 60));
      if (/WARNINGS/i.test(this.rxBuffer)) break;
    }
    return parseHostStatus(this.rxBuffer);
  }

  async print(bitmap: LabelBitmap, copies: number): Promise<void> {
    this.busy = true;
    try {
      await this.send(bitmapToZpl(bitmap, copies));
    } finally {
      this.busy = false;
    }
  }

  onDisconnect(cb: () => void) {
    this.disconnectCb = cb;
  }
}

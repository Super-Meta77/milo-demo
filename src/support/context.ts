import { firstName } from '../data/demo';
import { containedAllergens } from '../domain/allergens';
import { dayMonth } from '../domain/format';
import { productName } from '../domain/labels';
import { openPacks, timeLeft } from '../domain/openPacks';
import { shelfLifeText, STORAGE_ORDER } from '../domain/shelfLife';
import type { Category, Department, KitchenSettings, LabelRecord, Product, Staff } from '../domain/types';
import { translate } from '../i18n/strings';
import { LIMITS } from './limits';

/** What the support screens know about this venue and this phone. */
export interface SupportFacts {
  settings: KitchenSettings;
  workspace: Department;
  me: Staff | undefined;
  categories: Category[];
  products: Product[];
  labels: LabelRecord[];
  printer: { kind: string | null; model: string; conn: string; condition: string; waiting: number; failed: number };
  counts: { expired: number; today: number; tomorrow: number; printedToday: number; checkedToday: number };
  demo: boolean;
  /** When the snapshot was taken (defaults to now). */
  now?: number;
}

export const APP_VERSION = '0.1.0';

function printerLine(f: SupportFacts): string {
  const p = f.printer;
  if (!p.kind) return 'none connected';
  const state = p.conn !== 'connected' ? p.conn : p.condition === 'paperOut' ? 'out of labels' : p.condition === 'headOpen' ? 'lid open' : 'ready';
  const queue = [p.waiting && `${p.waiting} waiting`, p.failed && `${p.failed} failed or unsure`].filter(Boolean).join(', ');
  return `${p.kind === 'demo' ? 'demo printer (simulated)' : p.model || 'Zebra'} · ${state}${queue ? ` · queue: ${queue}` : ''}`;
}

/** "Demo (Simulated) · Ready", "ZD411d · Out of labels": the printer in the app's language. */
export function printerStatus(f: SupportFacts): string {
  const l = f.settings.lang;
  const p = f.printer;
  if (!p.kind) return translate(l, 'printer.disconnected');
  const name = p.kind === 'demo' ? `Demo (${translate(l, 'printer.simulated')})` : p.model || 'Zebra';
  const state =
    p.conn === 'disconnected' ? 'printer.disconnected'
    : p.conn === 'connecting' ? 'printer.connecting'
    : p.conn === 'reconnecting' ? 'printer.reconnecting'
    : p.condition === 'paperOut' ? 'printer.paperOut'
    : p.condition === 'headOpen' ? 'printer.headOpen'
    : 'printer.ready';
  return `${name} · ${translate(l, state)}`;
}

function productLine(p: Product, cats: Map<string, string>): string {
  const shelf = STORAGE_ORDER.filter((s) => p.shelfLife[s])
    .map((s) => `${s} ${shelfLifeText(p.shelfLife[s]!, 'en')}${s === p.defaultStorage ? ' (default)' : ''}`)
    .join(', ');
  const contains = containedAllergens(p);
  const extra = [
    p.names?.tr && `Turkish: ${p.names.tr}`,
    p.dateKind === 'bestBefore' && 'prints best before',
    p.openedKeep && `once opened: ${p.openedKeep}`,
    p.aliases.length > 0 && `nicknames: ${p.aliases.join(', ')}`,
  ].filter(Boolean);
  return `- ${productName(p, 'en')} [${cats.get(p.categoryId) ?? p.categoryId}] · ${shelf || 'no shelf life set'} · allergens: ${contains.length ? contains.join(', ') : 'none of the 14'}${extra.length ? ` · ${extra.join(' · ')}` : ''}`;
}

/**
 * A plain-text snapshot of this venue for the AI assistant: who is asking,
 * the printer, today's labels, and this workspace's products with their shelf
 * lives and allergens. Only the first name and role of the person asking are
 * included, never PINs or photos.
 */
export function venueSnapshot(f: SupportFacts): string {
  const cats = new Map(f.categories.map((c) => [c.id, c.names.en]));
  const ws = f.workspace === 'bar' ? 'Bar' : 'Kitchen';
  const head = [
    `Venue: ${f.settings.kitchenName || 'not named'}${f.demo ? ' (demo data)' : ''}`,
    `Workspace open: ${ws}`,
    `App language: ${f.settings.lang === 'tr' ? 'Turkish' : 'English'} (labels print in English)`,
    f.me ? `Asking: ${firstName(f.me.name)}, role ${f.me.role}` : 'Asking: not logged in',
    `Printer: ${printerLine(f)} · label size ${f.settings.labelSize} mm`,
    `Settings: use-by ends ${f.settings.useByRule === 'endOfDay' ? 'at 23:59 on the day' : 'at the same time as prep'} · allergens on labels ${f.settings.showAllergens ? 'on' : 'off'} · time zone ${f.settings.timeZone}`,
    `Today's labels (${ws}): ${f.counts.expired} expired and not checked off, ${f.counts.today} expire today, ${f.counts.tomorrow} expire tomorrow, ${f.counts.printedToday} printed today, ${f.counts.checkedToday} checked off today`,
    `${ws} categories: ${f.categories.map((c) => c.names.en).join(', ')}`,
    ...openPackLines(f, ws),
    `${ws} products (${f.products.length}):`,
  ].join('\n');
  let text = head;
  for (const p of f.products) {
    const next = `${text}\n${productLine(p, cats)}`;
    if (next.length > LIMITS.context - 60) {
      text += '\n- (more products not listed)';
      break;
    }
    text = next;
  }
  return text;
}

/** Packs open right now (dry store, milk, tins): when each was opened and how long it has left. */
function openPackLines(f: SupportFacts, ws: string): string[] {
  const now = f.now ?? Date.now();
  const tz = f.settings.timeZone;
  const packs = openPacks(f.labels, now, tz);
  const lines = packs.slice(0, 25).map(({ label: l, state }) => {
    const left = timeLeft(l.useBy, now, tz);
    const when = state === 'expired' ? 'PAST ITS DATE' : `${left.n} ${left.unit} left`;
    return `- ${l.productName}${l.quantity > 1 ? ` x${l.quantity}` : ''} · opened ${dayMonth(l.preppedAt, 'en', tz)} by ${l.staffInitials} · ${l.dateKind === 'bestBefore' ? 'best before' : 'use by'} ${dayMonth(l.useBy, 'en', tz)} (${when}) · label #${l.id}`;
  });
  if (packs.length > 25) lines.push(`- (${packs.length - 25} more)`);
  return [`Open packs (${ws}): ${packs.length}`, ...lines];
}

/** The support team's WhatsApp number (digits only, with country code), set at build time. */
export function supportNumber(): string {
  return String(import.meta.env.VITE_SUPPORT_WHATSAPP ?? '').replace(/\D/g, '');
}

/** The first WhatsApp message, filled in so support knows who's writing. */
export function whatsappText(f: SupportFacts, question = ''): string {
  const lang = f.settings.lang;
  const t = (k: Parameters<typeof translate>[1], v?: Record<string, string>) => translate(lang, k, v);
  const lines = [
    t('support.wa.hello'),
    `${t('support.wa.venue')}: ${f.settings.kitchenName || '-'} · ${translate(lang, `ws.${f.workspace}`)}`,
    f.me ? `${t('support.wa.me')}: ${firstName(f.me.name)} (${translate(lang, `role.${f.me.role}`)})` : '',
    `${t('support.wa.printer')}: ${printerStatus(f)}`,
    `Milo ${APP_VERSION}`,
    '',
    question.trim() || t('support.wa.question'),
  ];
  return lines.filter((l, i) => l || i === 5).join('\n');
}

/** A wa.me link that opens WhatsApp with the message ready to send. */
export function whatsappUrl(text: string, number = supportNumber()): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

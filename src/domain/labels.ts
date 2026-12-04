import { ALLERGENS, allergenName, containedAllergens } from './allergens';
import { clock, dayMonth, upper, weekdayShort } from './format';
import { computeUseBy } from './shelfLife';
import { endOfDay, toMinute } from './time';
import type { AllergenId, Department, KitchenSettings, Lang, LabelRecord, MixPart, Product, Staff, StorageKind } from './types';

/**
 * Labels always print in English, whatever language the team uses in the app,
 * so an inspector, an agency chef or the next shift can read every one.
 */
const WORDS = {
  prepped: 'PREPPED',
  opened: 'OPENED',
  useBy: 'USE BY',
  bestBefore: 'BEST BEFORE',
  allergens: 'ALLERGENS',
  none: 'NONE',
  by: 'BY',
  reprint: 'REPRINT',
  storage: { chilled: 'KEEP CHILLED', frozen: 'FROZEN', defrosted: 'DEFROSTED' },
  keep: { chilled: 'KEEP CHILLED', ambient: 'AMBIENT' },
} as const;

/** Unambiguous characters only: no 0/O, 1/I, 5/S, 8/B, 2/Z, 6/G. */
const ID_CHARS = 'ACDEFHJKLMNPRTUVWXY3479';

export function shortId(taken: Set<string>, random: () => number = Math.random): string {
  for (let attempt = 0; attempt < 1000; attempt++) {
    let id = '';
    for (let i = 0; i < 4; i++) id += ID_CHARS[Math.floor(random() * ID_CHARS.length)];
    if (!taken.has(id)) return id;
  }
  throw new Error('Could not allocate a label ID');
}

/** The name in the app's language (for finding and saying it). */
export function productName(product: Pick<Product, 'name' | 'names'>, lang: Lang): string {
  return product.names?.[lang] ?? product.name;
}

export function labelName(record: Pick<LabelRecord, 'productName' | 'productNames'>, lang: Lang): string {
  return record.productNames?.[lang] ?? record.productName;
}

/** The English name that goes on the label. */
/** The label a workspace printed most recently, counting reprints. Labels that didn't print don't count. */
export function lastPrinted(labels: LabelRecord[], ws: Department): { label: LabelRecord; at: number } | null {
  let best: { label: LabelRecord; at: number } | null = null;
  for (const l of labels) {
    if ((l.department ?? 'kitchen') !== ws || l.status !== 'printed') continue;
    const at = Math.max(l.createdAt, ...l.reprints.map((r) => r.at));
    if (!best || at > best.at) best = { label: l, at };
  }
  return best;
}

export function englishName(p: { name?: string; productName?: string; names?: Partial<Record<Lang, string>>; productNames?: Partial<Record<Lang, string>> }): string {
  return p.names?.en ?? p.productNames?.en ?? p.name ?? p.productName ?? '';
}

/** A Smart Mix ingredient that is past its date can't go into anything. */
export class ExpiredIngredientError extends Error {
  constructor(readonly labelId: string) {
    super(`Label #${labelId} is past its date`);
  }
}

export type UseByLimit = { kind: 'own' } | { kind: 'pack' } | { kind: 'mix'; part: MixPart };

/** The earliest date wins: the product's own shelf life, the pack's date, or any ingredient's. */
export function resolveUseBy(own: number, packEnd: number | null, parts: MixPart[]): { useBy: number; limit: UseByLimit } {
  let useBy = own;
  let limit: UseByLimit = { kind: 'own' };
  if (packEnd != null && packEnd < useBy) {
    useBy = packEnd;
    limit = { kind: 'pack' };
  }
  for (const part of parts) {
    if (part.useBy < useBy) {
      useBy = part.useBy;
      limit = { kind: 'mix', part };
    }
  }
  return { useBy, limit };
}

/** Everything in any ingredient is in the mix. */
export function mergeAllergens(own: AllergenId[], parts: Pick<LabelRecord, 'allergens'>[]): AllergenId[] {
  return ALLERGENS.filter((a) => own.includes(a) || parts.some((p) => p.allergens.includes(a)));
}

export function mixPart(l: LabelRecord): MixPart {
  return { id: l.id, productName: l.productName, emoji: l.emoji, useBy: l.useBy };
}

export interface CreateLabelArgs {
  product: Product;
  storage: StorageKind;
  preppedAt: number;
  staff: Pick<Staff, 'id' | 'initials'>;
  settings: KitchenSettings;
  quantity: number;
  takenIds: Set<string>;
  random?: () => number;
  /** Any instant on the date printed on the pack. */
  packDate?: number | null;
  /** Labelled batches it was made from. */
  mixFrom?: LabelRecord[];
}

export function ownUseBy(a: Pick<CreateLabelArgs, 'product' | 'storage' | 'preppedAt' | 'settings'>): number {
  const shelf = a.product.shelfLife[a.storage];
  if (!shelf) throw new Error(`${a.product.name} has no ${a.storage} shelf life`);
  return computeUseBy(toMinute(a.preppedAt), shelf, a.settings.useByRule, a.settings.timeZone);
}

export function createLabel(a: CreateLabelArgs): LabelRecord {
  const preppedAt = toMinute(a.preppedAt);
  const own = ownUseBy({ ...a, preppedAt });
  const ingredients = a.mixFrom ?? [];
  for (const ing of ingredients) if (ing.useBy <= preppedAt) throw new ExpiredIngredientError(ing.id);
  const parts = ingredients.map(mixPart);
  const packEnd = a.packDate != null ? endOfDay(a.packDate, a.settings.timeZone) : null;
  const { useBy } = resolveUseBy(own, packEnd, parts);
  return {
    id: shortId(a.takenIds, a.random),
    department: a.product.department,
    productId: a.product.id,
    productName: englishName(a.product),
    productNames: a.product.names,
    emoji: a.product.emoji,
    categoryId: a.product.categoryId,
    storage: a.storage,
    openedKeep: a.storage === 'opened' ? (a.product.openedKeep ?? 'chilled') : undefined,
    dateKind: a.product.dateKind ?? 'useBy',
    preppedAt,
    useBy,
    packDate: packEnd ?? undefined,
    mixFrom: parts.length ? parts : undefined,
    staffId: a.staff.id,
    staffInitials: a.staff.initials,
    allergens: mergeAllergens(containedAllergens(a.product), ingredients),
    showAllergens: a.settings.showAllergens,
    quantity: Math.max(1, Math.min(99, Math.round(a.quantity))),
    createdAt: Date.now(),
    reprints: [],
    status: 'queued',
  };
}

/** The text that goes on the label, ready to draw. Always English. */
export interface LabelView {
  code: string;
  reprint: string | null;
  title: string;
  prepLabel: string;
  prepValue: string;
  dateLabel: string;
  /** The big weekday block, e.g. "SAT". */
  day: string;
  date: string;
  time: string;
  allergens: { label: string; value: string } | null;
  storage: string;
  staff: string;
}

export function labelView(record: LabelRecord, tz: string, opts: { reprint?: boolean } = {}): LabelView {
  const u = (s: string) => upper(s, 'en');
  const storage =
    record.storage === 'opened' ? WORDS.keep[record.openedKeep ?? 'chilled'] : WORDS.storage[record.storage];
  return {
    code: `#${record.id}`,
    reprint: opts.reprint ? WORDS.reprint : null,
    title: u(englishName(record)),
    prepLabel: record.storage === 'opened' ? WORDS.opened : WORDS.prepped,
    prepValue: u(`${dayMonth(record.preppedAt, 'en', tz)} ${clock(record.preppedAt, tz)}`),
    dateLabel: record.dateKind === 'bestBefore' ? WORDS.bestBefore : WORDS.useBy,
    day: u(weekdayShort(record.useBy, 'en', tz)),
    date: u(dayMonth(record.useBy, 'en', tz)),
    time: clock(record.useBy, tz),
    allergens: record.showAllergens
      ? {
          label: WORDS.allergens,
          value: record.allergens.length ? record.allergens.map((a) => u(allergenName(a, 'en'))).join(' · ') : WORDS.none,
        }
      : null,
    storage,
    staff: `${WORDS.by} ${record.staffInitials}`,
  };
}

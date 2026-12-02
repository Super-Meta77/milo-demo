import { containedAllergens, allergenName } from './allergens';
import { clock, dayMonth, upper, weekdayShort } from './format';
import { computeUseBy } from './shelfLife';
import { toMinute } from './time';
import type {
  KitchenSettings,
  Lang,
  LabelRecord,
  Product,
  Staff,
  StorageKind,
} from './types';

const LABEL_WORDS: Record<
  Lang,
  {
    brand: string;
    prepped: string;
    useBy: string;
    allergens: string;
    none: string;
    by: string;
    reprint: string;
    storage: Record<StorageKind, string>;
  }
> = {
  en: {
    brand: 'MILO · PREP',
    prepped: 'PREPPED',
    useBy: 'USE BY',
    allergens: 'ALLERGENS',
    none: 'NONE',
    by: 'BY',
    reprint: 'REPRINT',
    storage: { chilled: 'KEEP CHILLED', frozen: 'FROZEN', defrosted: 'DEFROSTED' },
  },
  tr: {
    brand: 'MILO · HAZIRLIK',
    prepped: 'HAZIRLANDI',
    useBy: 'SKT',
    allergens: 'ALERJEN',
    none: 'YOK',
    by: 'HAZIRLAYAN',
    reprint: 'TEKRAR',
    storage: { chilled: 'SOĞUKTA SAKLA', frozen: 'DONMUŞ', defrosted: 'ÇÖZÜLMÜŞ' },
  },
};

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

export function productName(product: Pick<Product, 'name' | 'names'>, lang: Lang): string {
  return product.names?.[lang] ?? product.name;
}

export function labelName(record: Pick<LabelRecord, 'productName' | 'productNames'>, lang: Lang): string {
  return record.productNames?.[lang] ?? record.productName;
}

export interface CreateLabelArgs {
  product: Product;
  storage: StorageKind;
  preppedAt: number;
  staff: Staff;
  settings: KitchenSettings;
  quantity: number;
  takenIds: Set<string>;
  random?: () => number;
}

export function createLabel(a: CreateLabelArgs): LabelRecord {
  const shelf = a.product.shelfLife[a.storage];
  if (!shelf) throw new Error(`${a.product.name} has no ${a.storage} shelf life`);
  const preppedAt = toMinute(a.preppedAt);
  return {
    id: shortId(a.takenIds, a.random),
    productId: a.product.id,
    productName: a.product.name,
    productNames: a.product.names,
    emoji: a.product.emoji,
    categoryId: a.product.categoryId,
    storage: a.storage,
    preppedAt,
    useBy: computeUseBy(preppedAt, shelf, a.settings.useByRule, a.settings.timeZone),
    staffId: a.staff.id,
    staffInitials: a.staff.initials,
    allergens: containedAllergens(a.product),
    showAllergens: a.settings.showAllergens,
    quantity: Math.max(1, Math.min(99, Math.round(a.quantity))),
    createdAt: Date.now(),
    reprints: [],
    status: 'queued',
  };
}

/** The text that goes on the label, ready to draw. */
export interface LabelView {
  brand: string;
  code: string;
  reprint: string | null;
  title: string;
  prepLabel: string;
  prepValue: string;
  useByLabel: string;
  useByDay: string;
  useByDate: string;
  allergens: { label: string; value: string } | null;
  storage: string;
  staff: string;
}

export function labelView(
  record: LabelRecord,
  lang: Lang,
  tz: string,
  opts: { reprint?: boolean } = {},
): LabelView {
  const w = LABEL_WORDS[lang];
  const u = (s: string) => upper(s, lang);
  return {
    brand: w.brand,
    code: `#${record.id}`,
    reprint: opts.reprint ? w.reprint : null,
    title: u(labelName(record, lang)),
    prepLabel: w.prepped,
    prepValue: u(`${weekdayShort(record.preppedAt, lang, tz)} ${dayMonth(record.preppedAt, lang, tz)} ${clock(record.preppedAt, tz)}`),
    useByLabel: w.useBy,
    useByDay: u(weekdayShort(record.useBy, lang, tz)),
    useByDate: u(`${dayMonth(record.useBy, lang, tz)} ${clock(record.useBy, tz)}`),
    allergens: record.showAllergens
      ? {
          label: w.allergens,
          value: record.allergens.length
            ? record.allergens.map((a) => u(allergenName(a, lang))).join(' · ')
            : w.none,
        }
      : null,
    storage: w.storage[record.storage],
    staff: `${w.by} ${record.staffInitials}`,
  };
}

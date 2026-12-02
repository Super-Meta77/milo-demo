export type Lang = 'en' | 'tr';

export type StorageKind = 'chilled' | 'frozen' | 'defrosted';
export const STORAGE_KINDS: StorageKind[] = ['chilled', 'frozen', 'defrosted'];

export type DurationUnit = 'hours' | 'days';
export interface ShelfLife {
  amount: number;
  unit: DurationUnit;
}

/** The 14 allergens UK law requires businesses to declare. */
export type AllergenId =
  | 'celery'
  | 'gluten'
  | 'crustaceans'
  | 'eggs'
  | 'fish'
  | 'lupin'
  | 'milk'
  | 'molluscs'
  | 'mustard'
  | 'nuts'
  | 'peanuts'
  | 'sesame'
  | 'soya'
  | 'sulphites';

/** Every allergen must be explicitly set: there is no "blank". */
export type AllergenState = 'contains' | 'free';

export type CategoryId =
  | 'sauces'
  | 'meat'
  | 'fish'
  | 'veg'
  | 'soups'
  | 'dairy'
  | 'bakery'
  | 'desserts'
  | 'prep';

export interface Product {
  id: string;
  /** Name as the kitchen entered it. */
  name: string;
  /** Optional translations, used by the starter packs. */
  names?: Partial<Record<Lang, string>>;
  categoryId: CategoryId;
  emoji: string;
  shelfLife: Partial<Record<StorageKind, ShelfLife>>;
  defaultStorage: StorageKind;
  allergens: Partial<Record<AllergenId, AllergenState>>;
  /** Nicknames the team uses, for voice ("chix salad"). */
  aliases: string[];
  packId?: string;
}

export interface Staff {
  id: string;
  name: string;
  initials: string;
  color: string;
}

export type LabelSizeId = '40x30' | '40x40' | '50x40';
export type UseByRule = 'exact' | 'endOfDay';

export interface KitchenSettings {
  kitchenName: string;
  lang: Lang;
  labelSize: LabelSizeId;
  showAllergens: boolean;
  useByRule: UseByRule;
  timeZone: string;
  managerPin: string;
}

export type LabelStatus = 'queued' | 'printing' | 'printed' | 'failed' | 'uncertain';

/**
 * One printed label design (a job of N identical copies).
 * Everything needed to reprint it is a snapshot, so a reprint is always
 * exactly the original label: the use-by date never moves.
 */
export interface LabelRecord {
  id: string;
  productId: string;
  productName: string;
  productNames?: Partial<Record<Lang, string>>;
  emoji: string;
  categoryId: CategoryId;
  storage: StorageKind;
  preppedAt: number;
  useBy: number;
  staffId: string;
  staffInitials: string;
  allergens: AllergenId[];
  showAllergens: boolean;
  quantity: number;
  createdAt: number;
  reprints: { at: number; copies: number; staffInitials: string }[];
  status: LabelStatus;
  demo?: boolean;
}

export interface AuditEntry {
  id: string;
  at: number;
  /** A translation key and its values, so the log reads in the current language. */
  key: string;
  vars: Record<string, string>;
}

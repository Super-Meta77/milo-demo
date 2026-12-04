export type Lang = 'en' | 'tr';

/** Kitchen and Bar run side by side: their own products, labels and look. */
export type Department = 'kitchen' | 'bar';
export const DEPARTMENTS: Department[] = ['kitchen', 'bar'];

/** Access follows the person, not the phone. Managers can work in both. */
export type Role = 'kitchen' | 'bar' | 'manager';

/**
 * "Opened" is for packs and bottles: flour, syrups, oat milk (Dry Store in the product editor).
 * "Defrosted" is no longer offered; only labels printed before carry it.
 */
export type StorageKind = 'chilled' | 'frozen' | 'defrosted' | 'opened';
export const STORAGE_KINDS: StorageKind[] = ['chilled', 'frozen', 'defrosted', 'opened'];

export type DurationUnit = 'hours' | 'days' | 'weeks' | 'months';
export interface ShelfLife {
  amount: number;
  unit: DurationUnit;
}

/** What the date on the label means. Dry goods use best before, everything else use by. */
export type DateKind = 'useBy' | 'bestBefore';

/** Where an opened pack lives. */
export type OpenedKeep = 'chilled' | 'ambient';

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

export type KitchenCategoryId = 'sauces' | 'prep' | 'meat' | 'dairy' | 'veg' | 'dry' | 'other';
export type BarCategoryId = 'milk' | 'syrups' | 'juices' | 'garnish' | 'batches' | 'bardry' | 'drinks';
/** A built-in category, or one a manager added (any other id, e.g. "c-lq3k9"). */
export type CategoryId = KitchenCategoryId | BarCategoryId | (string & {});

export interface Category {
  id: CategoryId;
  department: Department;
  emoji: string;
  color: string;
  names: Record<Lang, string>;
}

/** Who acknowledged an expired label, and when: it leaves the alert list but stays on record. */
export interface Resolution {
  at: number;
  staffId: string;
  staffInitials: string;
}

export interface Product {
  id: string;
  department: Department;
  /** The English name: labels always print in English. */
  name: string;
  /** Translations, so the team can find and say it in their language. */
  names?: Partial<Record<Lang, string>>;
  categoryId: CategoryId;
  emoji: string;
  /** Optional small photo (a resized data URL kept on this device). */
  photo?: string;
  shelfLife: Partial<Record<StorageKind, ShelfLife>>;
  defaultStorage: StorageKind;
  /** Defaults to use by. */
  dateKind?: DateKind;
  /** Where it lives once opened. Defaults to chilled. */
  openedKeep?: OpenedKeep;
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
  role: Role;
  /** Four digits. A prototype keeps it on the device; a real build checks it on the server. */
  pin: string;
  /** Optional, and only with the person's agreement. Initials are used without it. */
  photo?: string;
}

export type LabelSizeId = '40x30' | '30x30' | '30x25' | '50x50';
export type UseByRule = 'exact' | 'endOfDay';

export interface KitchenSettings {
  kitchenName: string;
  lang: Lang;
  labelSize: LabelSizeId;
  showAllergens: boolean;
  useByRule: UseByRule;
  timeZone: string;
  /** Staff log in with a PIN too. Off: they tap their name; managers always use a PIN. */
  staffPin?: boolean;
}

export type LabelStatus = 'queued' | 'printing' | 'printed' | 'failed' | 'uncertain';

/** A labelled batch that went into a Smart Mix. */
export interface MixPart {
  id: string;
  productName: string;
  emoji: string;
  useBy: number;
}

/**
 * One printed label design (a job of N identical copies).
 * Everything needed to reprint it is a snapshot, so a reprint is always
 * exactly the original label: the use-by date never moves.
 */
export interface LabelRecord {
  id: string;
  department: Department;
  productId: string;
  /** English: what the label says. */
  productName: string;
  productNames?: Partial<Record<Lang, string>>;
  emoji: string;
  categoryId: CategoryId;
  storage: StorageKind;
  openedKeep?: OpenedKeep;
  dateKind: DateKind;
  preppedAt: number;
  useBy: number;
  /** The date printed on the pack, when staff entered one. */
  packDate?: number;
  /** Labelled batches this was made from (Smart Mix). */
  mixFrom?: MixPart[];
  staffId: string;
  staffInitials: string;
  allergens: AllergenId[];
  showAllergens: boolean;
  quantity: number;
  createdAt: number;
  reprints: { at: number; copies: number; staffInitials: string }[];
  status: LabelStatus;
  /** Set when someone checked the expired food and dealt with it. */
  resolved?: Resolution;
  /** An opened pack that was used up or binned: it's no longer open. */
  finished?: Resolution;
  demo?: boolean;
}

export interface AuditEntry {
  id: string;
  at: number;
  /** A translation key and its values, so the log reads in the current language. */
  key: string;
  vars: Record<string, string>;
}

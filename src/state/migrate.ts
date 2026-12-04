import { LEGACY_CATEGORY } from '../data/categories';
import { DEMO_STAFF, DEMO_USAGE, demoHistory } from '../data/demo';
import { PACK_BY_ID } from '../data/packs';
import { STORAGE_ORDER } from '../domain/shelfLife';
import type { CategoryId, KitchenSettings, LabelRecord, LabelSizeId, Product, Staff } from '../domain/types';

/* Version 1 shapes, before Kitchen and Bar. */
type V1Product = Omit<Product, 'department' | 'categoryId'> & { department?: Product['department']; categoryId: string };
type V1Label = Omit<LabelRecord, 'department' | 'dateKind' | 'categoryId'> & Partial<Pick<LabelRecord, 'department' | 'dateKind'>> & { categoryId: string };
type V1Staff = Omit<Staff, 'role' | 'pin'> & Partial<Pick<Staff, 'role' | 'pin'>>;
type V1Settings = Omit<KitchenSettings, 'labelSize'> & { labelSize: string; managerPin?: string };

export interface V1State {
  onboarded?: boolean;
  settings?: V1Settings;
  products?: V1Product[];
  staff?: V1Staff[];
  activeStaffId?: string | null;
  labels?: V1Label[];
  usage?: Record<string, number>;
  audit?: unknown[];
  packs?: string[];
}

const SIZE_MAP: Record<string, LabelSizeId> = { '40x30': '40x30', '40x40': '40x30', '50x40': '50x50' };
const cat = (c: string) => (LEGACY_CATEGORY[c] ?? c) as CategoryId;

/**
 * Brings a version 1 save (kitchen only, one manager PIN) up to version 2:
 * kitchen and bar departments, the new category tiles, roles and personal PINs.
 * A demo kitchen also gets the new Dry store and Bar starter menus, so every
 * new screen has something in it straight away. Everyone logs in again.
 */
export function migrateV1(old: V1State, now = Date.now()) {
  const products: Product[] = (old.products ?? []).map((p) => ({ ...p, department: p.department ?? 'kitchen', categoryId: cat(p.categoryId) }));
  let labels: LabelRecord[] = (old.labels ?? []).map((l) => ({
    ...l,
    department: l.department ?? 'kitchen',
    categoryId: cat(l.categoryId),
    dateKind: l.dateKind ?? 'useBy',
    productName: l.productNames?.en ?? l.productName,
  }));

  const demoById = new Map(DEMO_STAFF.map((s) => [s.id, s]));
  const staff: Staff[] = (old.staff ?? []).map((s) => {
    const d = demoById.get(s.id);
    return { ...s, role: s.role ?? d?.role ?? 'kitchen', pin: s.pin ?? d?.pin ?? '0000' };
  });
  if (!staff.some((s) => s.role === 'manager')) staff.unshift(DEMO_STAFF.find((s) => s.role === 'manager')!);
  if (!staff.some((s) => s.role === 'bar')) staff.push(...DEMO_STAFF.filter((s) => s.role === 'bar' && !staff.some((x) => x.id === s.id)));

  const { managerPin: _old, ...rest } = old.settings ?? ({} as V1Settings);
  const settings = { ...rest, labelSize: SIZE_MAP[rest.labelSize ?? '40x30'] ?? '40x30' } as KitchenSettings;

  const packs = [...(old.packs ?? [])];
  const usage = { ...(old.usage ?? {}) };
  const demo = labels.some((l) => l.demo);
  if (demo && old.onboarded) {
    const added: Product[] = [];
    for (const id of ['drystore', 'bar']) {
      if (packs.includes(id)) continue;
      packs.push(id);
      added.push(...PACK_BY_ID[id].products.filter((p) => !products.some((x) => x.id === p.id)));
    }
    products.push(...added);
    const taken = new Set(labels.map((l) => l.id));
    const fresh = demoHistory(added, staff, settings, now).filter((l) => !taken.has(l.id));
    labels = [...fresh, ...labels].sort((a, b) => b.createdAt - a.createdAt);
    for (const p of added) if (DEMO_USAGE[p.id]) usage[p.id] = DEMO_USAGE[p.id];
  }

  return {
    ...old,
    settings,
    products,
    labels,
    staff,
    packs,
    usage,
    demo,
    workspace: 'kitchen' as const,
    activeStaffId: null,
  };
}

/**
 * Version 2 to 3: Defrosted is no longer a storage type. Products keep their
 * other shelf lives; labels already printed stay as they are.
 */
export function dropDefrosted<T extends { products?: Product[] }>(state: T): T {
  return state.products ? { ...state, products: state.products.map(withoutDefrosted) } : state;
}

function withoutDefrosted(p: Product): Product {
  const { defrosted, ...rest } = p.shelfLife;
  if (!defrosted) return p;
  // Only ever defrosted: keep its shelf life as chilled rather than leave it unprintable.
  const shelfLife = STORAGE_ORDER.some((k) => rest[k]) ? rest : { chilled: defrosted };
  const defaultStorage = p.defaultStorage === 'defrosted' ? STORAGE_ORDER.find((k) => shelfLife[k])! : p.defaultStorage;
  return { ...p, shelfLife, defaultStorage };
}

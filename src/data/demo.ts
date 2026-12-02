import { containedAllergens } from '../domain/allergens';
import { shortId } from '../domain/labels';
import { computeUseBy } from '../domain/shelfLife';
import { toMinute } from '../domain/time';
import type { KitchenSettings, LabelRecord, Product, Staff } from '../domain/types';

export const STAFF_COLORS = ['#7DD35F', '#FFB547', '#5EC4F2', '#F28CD2', '#B79CFF', '#FF7A6B', '#F5D76E', '#5FE0C1'];

export const DEMO_STAFF: Staff[] = [
  { id: 'st-sg', name: 'Chef Serdar', initials: 'SG', color: STAFF_COLORS[0] },
  { id: 'st-ak', name: 'Ayşe Kaya', initials: 'AK', color: STAFF_COLORS[1] },
  { id: 'st-md', name: 'Mehmet Demir', initials: 'MD', color: STAFF_COLORS[2] },
  { id: 'st-lt', name: 'Lucy Turner', initials: 'LT', color: STAFF_COLORS[3] },
  { id: 'st-tw', name: 'Tom Walsh', initials: 'TW', color: STAFF_COLORS[4] },
  { id: 'st-es', name: 'Elif Şahin', initials: 'EŞ', color: STAFF_COLORS[5] },
];

export function initialsFor(name: string): string {
  const parts = name.replace(/^chef\s+/i, '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('tr-TR');
  return (parts[0][0] + parts[parts.length - 1][0]).toLocaleUpperCase('tr-TR');
}

/** [product id, hours before now, copies, staff index, reprinted?] */
const HISTORY: [string, number, number, number, boolean?][] = [
  ['tr-hummus', 74.5, 2, 1],
  ['med-chicken-salad', 50.2, 1, 3],
  ['tr-cacik', 49.4, 2, 1],
  ['tr-chicken-shish', 47.3, 3, 2],
  ['tr-ezme', 46.6, 1, 5],
  ['it-bechamel', 45.8, 1, 4],
  ['tr-lentil-soup', 44.9, 2, 0, true],
  ['med-tabbouleh', 26.4, 1, 3],
  ['tr-garlic-yoghurt', 25.1, 1, 1],
  ['tr-bulgur', 23.6, 2, 2],
  ['tr-shepherd-salad', 9.2, 2, 5],
  ['it-bolognese', 6.1, 4, 0],
  ['tr-lamb-shish', 4.7, 3, 2],
  ['med-sea-bass', 3.3, 2, 4],
  ['tr-hummus', 2.1, 2, 1],
  ['it-tomato-sauce', 1.2, 1, 0],
];

/** A believable few days of labels, so Today and the morning brief have something to show. */
export function demoHistory(products: Product[], staff: Staff[], settings: KitchenSettings, now = Date.now()): LabelRecord[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const taken = new Set<string>();
  const out: LabelRecord[] = [];
  for (const [pid, hoursAgo, copies, si, reprinted] of HISTORY) {
    const product = byId.get(pid);
    const who = staff[si % staff.length];
    if (!product || !who) continue;
    const storage = product.defaultStorage;
    const shelf = product.shelfLife[storage]!;
    const preppedAt = toMinute(now - hoursAgo * 3_600_000);
    const id = shortId(taken);
    taken.add(id);
    out.push({
      id,
      productId: product.id,
      productName: product.name,
      productNames: product.names,
      emoji: product.emoji,
      categoryId: product.categoryId,
      storage,
      preppedAt,
      useBy: computeUseBy(preppedAt, shelf, settings.useByRule, settings.timeZone),
      staffId: who.id,
      staffInitials: who.initials,
      allergens: containedAllergens(product),
      showAllergens: settings.showAllergens,
      quantity: copies,
      createdAt: preppedAt,
      reprints: reprinted ? [{ at: preppedAt + 5 * 3_600_000, copies: 1, staffInitials: staff[1].initials }] : [],
      status: 'printed',
      demo: true,
    });
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

export const DEMO_USAGE: Record<string, number> = {
  'tr-hummus': 18,
  'tr-chicken-shish': 15,
  'tr-cacik': 14,
  'tr-lamb-shish': 12,
  'it-bolognese': 11,
  'tr-lentil-soup': 10,
  'med-chicken-salad': 9,
  'tr-ezme': 8,
};

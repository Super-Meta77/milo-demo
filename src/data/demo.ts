import { containedAllergens } from '../domain/allergens';
import { englishName, shortId } from '../domain/labels';
import { computeUseBy } from '../domain/shelfLife';
import { toMinute } from '../domain/time';
import type { KitchenSettings, LabelRecord, Product, Staff } from '../domain/types';

export const STAFF_COLORS = ['#7DD35F', '#FFB547', '#5EC4F2', '#F28CD2', '#B79CFF', '#FF7A6B', '#F5D76E', '#5FE0C1'];

/** Demo logins. PINs are shown on the presenter panel and under the PIN pad. */
export const DEMO_STAFF: Staff[] = [
  { id: 'st-sa', name: 'Selim Arslan', initials: 'SA', color: STAFF_COLORS[7], role: 'manager', pin: '1234' },
  { id: 'st-sg', name: 'Chef Serdar', initials: 'SG', color: STAFF_COLORS[0], role: 'kitchen', pin: '1111' },
  { id: 'st-ak', name: 'Ayşe Kaya', initials: 'AK', color: STAFF_COLORS[1], role: 'kitchen', pin: '2222' },
  { id: 'st-md', name: 'Mehmet Demir', initials: 'MD', color: STAFF_COLORS[2], role: 'kitchen', pin: '3333' },
  { id: 'st-lt', name: 'Lucy Turner', initials: 'LT', color: STAFF_COLORS[3], role: 'kitchen', pin: '4444' },
  { id: 'st-tw', name: 'Tom Walsh', initials: 'TW', color: STAFF_COLORS[4], role: 'bar', pin: '5555' },
  { id: 'st-es', name: 'Elif Şahin', initials: 'EŞ', color: STAFF_COLORS[5], role: 'bar', pin: '6666' },
  { id: 'st-dy', name: 'Deniz Yıldız', initials: 'DY', color: STAFF_COLORS[6], role: 'bar', pin: '7777' },
];

export function initialsFor(name: string): string {
  const parts = name.replace(/^chef\s+/i, '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('tr-TR');
  return (parts[0][0] + parts[parts.length - 1][0]).toLocaleUpperCase('tr-TR');
}

/** First name for greetings: "Chef Serdar" → "Serdar". */
export function firstName(name: string): string {
  return name.replace(/^chef\s+/i, '').trim().split(/\s+/)[0] ?? name;
}

/** [product id, hours before now, copies, staff id, reprinted?] */
const HISTORY: [string, number, number, string, boolean?][] = [
  // Kitchen
  ['tr-hummus', 74.5, 2, 'st-ak'],
  ['med-chicken-salad', 50.2, 1, 'st-lt'],
  ['tr-cacik', 49.4, 2, 'st-ak'],
  ['tr-chicken-shish', 47.3, 3, 'st-md'],
  ['tr-ezme', 46.6, 1, 'st-lt'],
  ['it-bechamel', 45.8, 1, 'st-sg'],
  ['tr-lentil-soup', 44.9, 2, 'st-sg', true],
  ['med-tabbouleh', 26.4, 1, 'st-lt'],
  ['tr-garlic-yoghurt', 25.1, 1, 'st-ak'],
  ['tr-bulgur', 23.6, 2, 'st-md'],
  ['tr-shepherd-salad', 9.2, 2, 'st-lt'],
  ['it-bolognese', 6.1, 4, 'st-sg'],
  ['tr-lamb-shish', 4.7, 3, 'st-md'],
  ['med-sea-bass', 3.3, 2, 'st-sa'],
  ['tr-hummus', 2.1, 2, 'st-ak'],
  ['it-tomato-sauce', 1.2, 1, 'st-sg'],
  // Kitchen dry store and opened packs
  ['dry-flour', 24 * 18, 1, 'st-md'],
  ['dry-mayonnaise', 24 * 9, 1, 'st-ak'],
  ['dry-rice', 24 * 26, 2, 'st-md'],
  ['dry-pasta', 24 * 6, 1, 'st-sg'],
  ['dry-olive-oil', 24 * 41, 1, 'st-sg'],
  ['dry-sunflower-oil', 24 * 79, 1, 'st-md'],
  ['dry-cumin', 24 * 63, 1, 'st-ak'],
  ['dry-chilli-flakes', 24 * 150, 1, 'st-ak'],
  ['dry-soy-sauce', 24 * 33, 1, 'st-lt'],
  ['dry-breadcrumbs', 24 * 26.5, 1, 'st-lt'],
  ['it-mozzarella', 52, 1, 'st-lt'],
  ['dry-tomatoes-tin', 20, 1, 'st-sg'],
  // Bar
  ['bar-sugar-syrup', 24 * 12, 2, 'st-dy'],
  ['bar-coffee-beans', 24 * 23, 2, 'st-tw'],
  ['bar-matcha', 24 * 15, 1, 'st-es'],
  ['bar-vanilla-syrup', 24 * 20, 1, 'st-dy'],
  ['bar-negroni-batch', 24 * 6, 1, 'st-tw'],
  ['bar-passion-puree', 100, 1, 'st-es'],
  ['bar-whole-milk', 70, 1, 'st-tw'],
  ['bar-orange-juice', 46.5, 1, 'st-es'],
  ['bar-oat-milk', 30, 1, 'st-es'],
  ['bar-mint', 30, 1, 'st-es'],
  ['bar-lime-juice', 26, 2, 'st-tw', true],
  ['bar-espresso-batch', 20, 1, 'st-tw'],
  ['bar-lemon-juice', 5, 1, 'st-dy'],
  ['bar-lime-wedges', 3, 2, 'st-dy'],
];

/** A believable few days of labels, so Today and the morning brief have something to show. */
export function demoHistory(products: Product[], staff: Staff[], settings: KitchenSettings, now = Date.now()): LabelRecord[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const people = new Map(staff.map((s) => [s.id, s]));
  const taken = new Set<string>();
  const out: LabelRecord[] = [];
  for (const [pid, hoursAgo, copies, sid, reprinted] of HISTORY) {
    const product = byId.get(pid);
    const who = people.get(sid) ?? staff[0];
    if (!product || !who) continue;
    const storage = product.defaultStorage;
    const shelf = product.shelfLife[storage]!;
    const preppedAt = toMinute(now - hoursAgo * 3_600_000);
    const id = shortId(taken);
    taken.add(id);
    out.push({
      id,
      department: product.department,
      productId: product.id,
      productName: englishName(product),
      productNames: product.names,
      emoji: product.emoji,
      categoryId: product.categoryId,
      storage,
      openedKeep: storage === 'opened' ? (product.openedKeep ?? 'chilled') : undefined,
      dateKind: product.dateKind ?? 'useBy',
      preppedAt,
      useBy: computeUseBy(preppedAt, shelf, settings.useByRule, settings.timeZone),
      staffId: who.id,
      staffInitials: who.initials,
      allergens: containedAllergens(product),
      showAllergens: settings.showAllergens,
      quantity: copies,
      createdAt: preppedAt,
      reprints: reprinted ? [{ at: preppedAt + 5 * 3_600_000, copies: 1, staffInitials: who.initials }] : [],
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
  'dry-tomatoes-tin': 7,
  'bar-lime-juice': 16,
  'bar-oat-milk': 14,
  'bar-sugar-syrup': 11,
  'bar-mint': 10,
  'bar-espresso-batch': 9,
  'bar-whole-milk': 9,
  'bar-lime-wedges': 8,
  'bar-orange-juice': 6,
};

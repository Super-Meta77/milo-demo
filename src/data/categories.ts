import type { Category, CategoryId, Department } from '../domain/types';

export type { Category };

/** The starting categories. Managers can add, rename and remove them: the live list is in the app store. */
export const CATEGORIES: Category[] = [
  // Kitchen
  { id: 'sauces', department: 'kitchen', emoji: '🥣', color: '#F2A93B', names: { en: 'Sauces', tr: 'Soslar' } },
  { id: 'prep', department: 'kitchen', emoji: '🔪', color: '#9B84E8', names: { en: 'Prep', tr: 'Hazırlık' } },
  { id: 'meat', department: 'kitchen', emoji: '🥩', color: '#F06B5D', names: { en: 'Meat & Fish', tr: 'Et & balık' } },
  { id: 'dairy', department: 'kitchen', emoji: '🧀', color: '#E6C34A', names: { en: 'Dairy', tr: 'Süt ürünleri' } },
  { id: 'veg', department: 'kitchen', emoji: '🥗', color: '#6DBF4B', names: { en: 'Veg & Fruit', tr: 'Sebze & meyve' } },
  { id: 'dry', department: 'kitchen', emoji: '🫙', color: '#C9935E', names: { en: 'Dry Store', tr: 'Kuru depo' } },
  { id: 'other', department: 'kitchen', emoji: '🍰', color: '#E47FC4', names: { en: 'Other', tr: 'Diğer' } },
  // Bar
  { id: 'milk', department: 'bar', emoji: '🥛', color: '#9CC7EA', names: { en: 'Milk & Alternatives', tr: 'Süt & alternatifler' } },
  { id: 'syrups', department: 'bar', emoji: '🍯', color: '#E8A557', names: { en: 'Syrups', tr: 'Şuruplar' } },
  { id: 'juices', department: 'bar', emoji: '🍊', color: '#F58A4A', names: { en: 'Juices & Purées', tr: 'Meyve suyu & püre' } },
  { id: 'garnish', department: 'bar', emoji: '🍋', color: '#C3D84C', names: { en: 'Garnishes', tr: 'Garnitürler' } },
  { id: 'batches', department: 'bar', emoji: '🍸', color: '#E47FC4', names: { en: 'Cocktail batches', tr: 'Kokteyl bazları' } },
  { id: 'bardry', department: 'bar', emoji: '🫙', color: '#C9935E', names: { en: 'Dry Store', tr: 'Kuru depo' } },
  { id: 'drinks', department: 'bar', emoji: '🥤', color: '#5EB8E8', names: { en: 'Other drinks', tr: 'Diğer içecekler' } },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<CategoryId, Category>;

/** The Dry Store tiles: packs, tins and jars, with a shelf life once opened. */
export function isDryStore(categoryId: string | undefined): boolean {
  return categoryId === 'dry' || categoryId === 'bardry';
}

export function categoriesFor(ws: Department, list: Category[] = CATEGORIES): Category[] {
  return list.filter((c) => c.department === ws);
}

/** Colours offered for a new category. */
export const CATEGORY_COLORS = ['#F06B5D', '#F58A4A', '#F2A93B', '#E6C34A', '#C3D84C', '#6DBF4B', '#3FBFA0', '#5EB8E8', '#9CC7EA', '#9B84E8', '#E47FC4', '#C9935E'];

/** Categories from before Kitchen and Bar, mapped onto the new kitchen tiles. */
export const LEGACY_CATEGORY: Record<string, CategoryId> = {
  fish: 'meat',
  soups: 'prep',
  bakery: 'prep',
  desserts: 'other',
};

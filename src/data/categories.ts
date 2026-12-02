import type { CategoryId, Lang } from '../domain/types';

export interface Category {
  id: CategoryId;
  emoji: string;
  color: string;
  names: Record<Lang, string>;
}

export const CATEGORIES: Category[] = [
  { id: 'meat', emoji: '🥩', color: '#FF7A6B', names: { en: 'Meat', tr: 'Et' } },
  { id: 'sauces', emoji: '🥣', color: '#FFB547', names: { en: 'Sauces & dips', tr: 'Soslar' } },
  { id: 'veg', emoji: '🥗', color: '#7DD35F', names: { en: 'Salads & veg', tr: 'Salata & sebze' } },
  { id: 'soups', emoji: '🍲', color: '#FF9A52', names: { en: 'Soups', tr: 'Çorbalar' } },
  { id: 'fish', emoji: '🐟', color: '#5EC4F2', names: { en: 'Fish', tr: 'Balık' } },
  { id: 'prep', emoji: '🔪', color: '#B79CFF', names: { en: 'Prep & mains', tr: 'Hazırlık' } },
  { id: 'dairy', emoji: '🧀', color: '#F5D76E', names: { en: 'Dairy', tr: 'Süt ürünleri' } },
  { id: 'bakery', emoji: '🥖', color: '#D9A877', names: { en: 'Dough & bakery', tr: 'Hamur & fırın' } },
  { id: 'desserts', emoji: '🍰', color: '#F28CD2', names: { en: 'Desserts', tr: 'Tatlılar' } },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<CategoryId, Category>;

import type { AllergenId, AllergenState, Lang, Product } from './types';

export const ALLERGENS: AllergenId[] = [
  'celery',
  'gluten',
  'crustaceans',
  'eggs',
  'fish',
  'lupin',
  'milk',
  'molluscs',
  'mustard',
  'nuts',
  'peanuts',
  'sesame',
  'soya',
  'sulphites',
];

const NAMES: Record<Lang, Record<AllergenId, string>> = {
  en: {
    celery: 'Celery',
    gluten: 'Gluten',
    crustaceans: 'Crustaceans',
    eggs: 'Eggs',
    fish: 'Fish',
    lupin: 'Lupin',
    milk: 'Milk',
    molluscs: 'Molluscs',
    mustard: 'Mustard',
    nuts: 'Nuts',
    peanuts: 'Peanuts',
    sesame: 'Sesame',
    soya: 'Soya',
    sulphites: 'Sulphites',
  },
  tr: {
    celery: 'Kereviz',
    gluten: 'Gluten',
    crustaceans: 'Kabuklular',
    eggs: 'Yumurta',
    fish: 'Balık',
    lupin: 'Acı bakla',
    milk: 'Süt',
    molluscs: 'Yumuşakçalar',
    mustard: 'Hardal',
    nuts: 'Kuruyemiş',
    peanuts: 'Yer fıstığı',
    sesame: 'Susam',
    soya: 'Soya',
    sulphites: 'Sülfit',
  },
};

export const ALLERGEN_EMOJI: Record<AllergenId, string> = {
  celery: '🥬',
  gluten: '🌾',
  crustaceans: '🦐',
  eggs: '🥚',
  fish: '🐟',
  lupin: '🌼',
  milk: '🥛',
  molluscs: '🦪',
  mustard: '🟡',
  nuts: '🌰',
  peanuts: '🥜',
  sesame: '⚪',
  soya: '🫘',
  sulphites: '🍷',
};

export function allergenName(id: AllergenId, lang: Lang): string {
  return NAMES[lang][id];
}

export function containedAllergens(product: Pick<Product, 'allergens'>): AllergenId[] {
  return ALLERGENS.filter((a) => product.allergens[a] === 'contains');
}

/** True when every one of the 14 allergens has been explicitly answered. */
export function allergensComplete(map: Partial<Record<AllergenId, AllergenState>>): boolean {
  return ALLERGENS.every((a) => map[a] === 'contains' || map[a] === 'free');
}

/** Build a complete allergen map from the list of allergens a dish contains. */
export function allergenMap(contains: AllergenId[]): Record<AllergenId, AllergenState> {
  const map = {} as Record<AllergenId, AllergenState>;
  for (const a of ALLERGENS) map[a] = contains.includes(a) ? 'contains' : 'free';
  return map;
}

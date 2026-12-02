import { allergenMap } from '../domain/allergens';
import type { AllergenId, CategoryId, Lang, Product, ShelfLife } from '../domain/types';

/**
 * Starter menus so a kitchen is up and running in minutes.
 * Shelf lives follow the client's working defaults (about 2 days chilled,
 * up to 29 days frozen, 24 hours once defrosted) and allergens are typical
 * for each dish. SAMPLE DATA: every kitchen's manager confirms their own.
 */

export interface Pack {
  id: string;
  emoji: string;
  names: Record<Lang, string>;
  blurb: Record<Lang, string>;
  products: Product[];
}

const d = (amount: number): ShelfLife => ({ amount, unit: 'days' });
const h = (amount: number): ShelfLife => ({ amount, unit: 'hours' });

function p(
  pack: string,
  key: string,
  en: string,
  tr: string,
  categoryId: CategoryId,
  emoji: string,
  chilled: number,
  frozen: number | null,
  contains: AllergenId[],
  aliases: string[] = [],
): Product {
  const shelfLife: Product['shelfLife'] = { chilled: d(chilled) };
  if (frozen) {
    shelfLife.frozen = d(frozen);
    shelfLife.defrosted = h(24);
  }
  return {
    id: `${pack}-${key}`,
    name: en,
    names: { en, tr },
    categoryId,
    emoji,
    shelfLife,
    defaultStorage: 'chilled',
    allergens: allergenMap(contains),
    aliases,
    packId: pack,
  };
}

const turkish: Pack = {
  id: 'turkish',
  emoji: '🥙',
  names: { en: 'Turkish', tr: 'Türk mutfağı' },
  blurb: { en: 'Grill, mezze and pide', tr: 'Izgara, meze ve pide' },
  products: [
    p('tr', 'lamb-shish', 'Lamb shish', 'Kuzu şiş', 'meat', '🍢', 2, 29, ['milk'], ['lamb', 'kuzu']),
    p('tr', 'chicken-shish', 'Chicken shish', 'Tavuk şiş', 'meat', '🍢', 2, 29, ['milk'], ['chicken skewers']),
    p('tr', 'adana', 'Adana kebab mix', 'Adana harcı', 'meat', '🥩', 1, 29, [], ['adana']),
    p('tr', 'kofte', 'Köfte mix', 'Köfte harcı', 'meat', '🧆', 1, 29, ['gluten', 'eggs'], ['kofte', 'meatballs']),
    p('tr', 'chicken-doner', 'Chicken döner', 'Tavuk döner', 'meat', '🥙', 2, 29, ['milk'], ['doner', 'chicken doner']),
    p('tr', 'hummus', 'Hummus', 'Humus', 'sauces', '🫘', 3, null, ['sesame'], ['houmous', 'humus']),
    p('tr', 'cacik', 'Cacık', 'Cacık', 'sauces', '🥒', 2, null, ['milk'], ['cacik', 'jajik', 'tzatziki']),
    p('tr', 'ezme', 'Ezme', 'Acılı ezme', 'sauces', '🌶️', 2, null, [], ['spicy salad', 'acili ezme']),
    p('tr', 'garlic-yoghurt', 'Garlic yoghurt', 'Sarımsaklı yoğurt', 'sauces', '🧄', 3, null, ['milk'], ['garlic sauce']),
    p('tr', 'tahini-sauce', 'Tahini sauce', 'Tahin sosu', 'sauces', '🥣', 3, null, ['sesame'], ['tahini']),
    p('tr', 'lentil-soup', 'Lentil soup', 'Mercimek çorbası', 'soups', '🍲', 2, 29, ['celery'], ['lentil', 'mercimek']),
    p('tr', 'shepherd-salad', 'Shepherd salad', 'Çoban salatası', 'veg', '🥗', 1, null, [], ['coban', 'coban salata']),
    p('tr', 'imam-bayildi', 'İmam bayıldı', 'İmam bayıldı', 'veg', '🍆', 2, null, [], ['imam', 'stuffed aubergine']),
    p('tr', 'vine-leaves', 'Stuffed vine leaves', 'Yaprak sarma', 'veg', '🍃', 3, 29, [], ['dolma', 'sarma']),
    p('tr', 'bulgur', 'Bulgur pilaf', 'Bulgur pilavı', 'prep', '🍚', 2, 29, ['gluten'], ['bulgur']),
    p('tr', 'rice-pilaf', 'Rice pilaf', 'Pirinç pilavı', 'prep', '🍚', 1, null, ['milk'], ['rice', 'pilav']),
    p('tr', 'sumac-onions', 'Sumac onions', 'Sumaklı soğan', 'prep', '🧅', 2, null, [], ['onions', 'sogan']),
    p('tr', 'lahmacun-dough', 'Lahmacun dough', 'Lahmacun hamuru', 'bakery', '🫓', 2, 29, ['gluten'], ['lahmacun']),
    p('tr', 'pide-dough', 'Pide dough', 'Pide hamuru', 'bakery', '🫓', 2, 29, ['gluten'], ['pide']),
    p('tr', 'baklava', 'Baklava', 'Baklava', 'desserts', '🍯', 5, 29, ['gluten', 'nuts', 'milk'], []),
    p('tr', 'sutlac', 'Rice pudding', 'Sütlaç', 'desserts', '🍮', 3, null, ['milk'], ['sutlac']),
  ],
};

const mediterranean: Pack = {
  id: 'mediterranean',
  emoji: '🫒',
  names: { en: 'Mediterranean', tr: 'Akdeniz' },
  blurb: { en: 'Seafood, salads and mezze', tr: 'Deniz ürünleri, salata ve meze' },
  products: [
    p('med', 'chicken-salad', 'Chicken salad', 'Tavuk salatası', 'veg', '🥗', 2, null, ['celery', 'eggs', 'mustard'], ['chix salad']),
    p('med', 'greek-salad', 'Greek salad', 'Yunan salatası', 'veg', '🥗', 1, null, ['milk'], ['greek']),
    p('med', 'tabbouleh', 'Tabbouleh', 'Tabule', 'veg', '🌿', 2, null, ['gluten'], ['tabouli']),
    p('med', 'roast-veg', 'Roasted vegetables', 'Közlenmiş sebze', 'veg', '🫑', 3, null, [], ['roast veg']),
    p('med', 'baba-ganoush', 'Baba ganoush', 'Babagannuş', 'sauces', '🍆', 3, null, ['sesame'], ['baba']),
    p('med', 'muhammara', 'Muhammara', 'Muhammara', 'sauces', '🌶️', 4, null, ['nuts', 'gluten'], []),
    p('med', 'lemon-dressing', 'Lemon herb dressing', 'Limonlu sos', 'sauces', '🍋', 5, null, ['mustard'], ['lemon dressing']),
    p('med', 'falafel', 'Falafel mix', 'Falafel harcı', 'prep', '🧆', 2, 29, ['gluten'], ['falafel']),
    p('med', 'halloumi', 'Halloumi', 'Hellim', 'dairy', '🧀', 3, null, ['milk'], ['hellim']),
    p('med', 'sea-bass', 'Sea bass fillets', 'Levrek fileto', 'fish', '🐟', 1, 29, ['fish'], ['sea bass', 'levrek']),
    p('med', 'calamari', 'Calamari', 'Kalamar', 'fish', '🦑', 1, 29, ['molluscs', 'gluten'], ['squid']),
    p('med', 'king-prawns', 'King prawns', 'Karides', 'fish', '🦐', 1, 29, ['crustaceans'], ['prawns', 'shrimp']),
  ],
};

const italian: Pack = {
  id: 'italian',
  emoji: '🍝',
  names: { en: 'Italian', tr: 'İtalyan' },
  blurb: { en: 'Sauces, pasta and pizza', tr: 'Sos, makarna ve pizza' },
  products: [
    p('it', 'bolognese', 'Bolognese sauce', 'Bolonez sos', 'sauces', '🍝', 3, 29, ['celery', 'sulphites'], ['bolo', 'ragu']),
    p('it', 'tomato-sauce', 'Tomato sauce', 'Domates sosu', 'sauces', '🍅', 3, 29, [], ['napoli', 'marinara']),
    p('it', 'pesto', 'Basil pesto', 'Fesleğenli pesto', 'sauces', '🌿', 5, null, ['milk', 'nuts'], ['pesto']),
    p('it', 'bechamel', 'Béchamel', 'Beşamel sos', 'sauces', '🥛', 2, null, ['milk', 'gluten'], ['bechamel', 'white sauce']),
    p('it', 'caesar', 'Caesar dressing', 'Sezar sos', 'sauces', '🥣', 3, null, ['eggs', 'fish', 'milk', 'mustard'], ['caesar']),
    p('it', 'lasagne', 'Lasagne', 'Lazanya', 'prep', '🍝', 2, 29, ['gluten', 'milk', 'eggs', 'celery'], ['lasagna']),
    p('it', 'arancini', 'Arancini', 'Arancini', 'prep', '🍙', 2, 29, ['gluten', 'milk', 'eggs'], []),
    p('it', 'fresh-pasta', 'Fresh pasta', 'Taze makarna', 'bakery', '🍝', 2, 29, ['gluten', 'eggs'], ['pasta']),
    p('it', 'pizza-dough', 'Pizza dough', 'Pizza hamuru', 'bakery', '🍕', 2, 29, ['gluten'], ['dough']),
    p('it', 'mozzarella', 'Mozzarella (opened)', 'Mozzarella (açık)', 'dairy', '🧀', 3, null, ['milk'], ['mozzarella', 'mozz']),
    p('it', 'tiramisu', 'Tiramisu', 'Tiramisu', 'desserts', '🍰', 2, null, ['eggs', 'milk', 'gluten'], []),
    p('it', 'panna-cotta', 'Panna cotta', 'Panna cotta', 'desserts', '🍮', 3, null, ['milk'], []),
  ],
};

const pub: Pack = {
  id: 'pub',
  emoji: '🥧',
  names: { en: 'British pub', tr: 'İngiliz pub' },
  blurb: { en: 'Roasts, pies and puddings', tr: 'Rosto, turta ve puding' },
  products: [
    p('pub', 'roast-beef', 'Roast beef', 'Dana rosto', 'meat', '🥩', 3, 29, [], ['beef']),
    p('pub', 'roast-chicken', 'Roast chicken', 'Fırın tavuk', 'meat', '🍗', 2, 29, [], ['chicken']),
    p('pub', 'fish-fillets', 'Fish fillets', 'Balık fileto', 'fish', '🐟', 1, 29, ['fish'], ['cod', 'haddock']),
    p('pub', 'gravy', 'Gravy', 'Et sosu', 'sauces', '🥣', 3, 29, ['gluten', 'celery'], []),
    p('pub', 'tartare', 'Tartare sauce', 'Tartar sos', 'sauces', '🥚', 5, null, ['eggs', 'mustard'], ['tartar']),
    p('pub', 'coleslaw', 'Coleslaw', 'Lahana salatası', 'veg', '🥗', 2, null, ['eggs', 'mustard'], ['slaw']),
    p('pub', 'beer-batter', 'Beer batter', 'Bira hamuru', 'prep', '🍺', 1, null, ['gluten'], ['batter']),
    p('pub', 'mash', 'Mashed potato', 'Patates püresi', 'prep', '🥔', 2, null, ['milk'], ['mash']),
    p('pub', 'cottage-pie', 'Cottage pie', 'Çoban turtası', 'prep', '🥧', 2, 29, ['celery', 'milk', 'gluten'], ['pie']),
    p('pub', 'yorkshire', 'Yorkshire batter', 'Yorkshire hamuru', 'bakery', '🥞', 1, null, ['gluten', 'eggs', 'milk'], ['yorkies']),
    p('pub', 'sticky-toffee', 'Sticky toffee pudding', 'Karamelli puding', 'desserts', '🍮', 3, 29, ['gluten', 'eggs', 'milk'], ['sticky toffee', 'stp']),
    p('pub', 'custard', 'Custard', 'Krema sos', 'desserts', '🍮', 2, null, ['milk', 'eggs'], []),
  ],
};

export const PACKS: Pack[] = [turkish, mediterranean, italian, pub];
export const PACK_BY_ID = Object.fromEntries(PACKS.map((pk) => [pk.id, pk])) as Record<string, Pack>;
export const DEMO_PACKS = ['turkish', 'mediterranean', 'italian'];

import { allergenMap } from '../domain/allergens';
import type { AllergenId, CategoryId, DateKind, Department, Lang, OpenedKeep, Product, ShelfLife, StorageKind } from '../domain/types';
import { LEGACY_CATEGORY } from './categories';

/**
 * Starter menus so a kitchen (and its bar) is up and running in minutes.
 * Shelf lives follow the client's working defaults (about 2 days chilled,
 * up to 29 days frozen) and allergens are typical
 * for each dish. SAMPLE DATA: every manager confirms their own.
 */

export interface Pack {
  id: string;
  department: Department;
  emoji: string;
  names: Record<Lang, string>;
  blurb: Record<Lang, string>;
  products: Product[];
}

const d = (amount: number): ShelfLife => ({ amount, unit: 'days' });
const h = (amount: number): ShelfLife => ({ amount, unit: 'hours' });
const w = (amount: number): ShelfLife => ({ amount, unit: 'weeks' });
const mo = (amount: number): ShelfLife => ({ amount, unit: 'months' });

/** A dish prepped in the kitchen: chilled for N days, optionally frozen. */
function p(
  pack: string,
  key: string,
  en: string,
  tr: string,
  categoryId: CategoryId | keyof typeof LEGACY_CATEGORY,
  emoji: string,
  chilled: number,
  frozen: number | null,
  contains: AllergenId[],
  aliases: string[] = [],
): Product {
  const shelfLife: Product['shelfLife'] = { chilled: d(chilled) };
  if (frozen) shelfLife.frozen = d(frozen);
  return {
    id: `${pack}-${key}`,
    department: 'kitchen',
    name: en,
    names: { en, tr },
    categoryId: (LEGACY_CATEGORY[categoryId] ?? categoryId) as CategoryId,
    emoji,
    shelfLife,
    defaultStorage: 'chilled',
    allergens: allergenMap(contains),
    aliases,
    packId: pack,
  };
}

interface Spec {
  en: string;
  tr: string;
  cat: CategoryId;
  emoji: string;
  shelf: Partial<Record<StorageKind, ShelfLife>>;
  def?: StorageKind;
  date?: DateKind;
  keep?: OpenedKeep;
  contains?: AllergenId[];
  aliases?: string[];
}

/** Anything else: opened packs, bar prep, batches. */
function item(pack: string, key: string, department: Department, s: Spec): Product {
  const storages = Object.keys(s.shelf) as StorageKind[];
  return {
    id: `${pack}-${key}`,
    department,
    name: s.en,
    names: { en: s.en, tr: s.tr },
    categoryId: s.cat,
    emoji: s.emoji,
    shelfLife: s.shelf,
    defaultStorage: s.def ?? storages[0],
    dateKind: s.date,
    openedKeep: s.shelf.opened ? (s.keep ?? 'chilled') : undefined,
    allergens: allergenMap(s.contains ?? []),
    aliases: s.aliases ?? [],
    packId: pack,
  };
}

const turkish: Pack = {
  id: 'turkish',
  department: 'kitchen',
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
    p('tr', 'sumac-onions', 'Sumac onions', 'Sumaklı soğan', 'veg', '🧅', 2, null, [], ['onions', 'sogan']),
    p('tr', 'lahmacun-dough', 'Lahmacun dough', 'Lahmacun hamuru', 'bakery', '🫓', 2, 29, ['gluten'], ['lahmacun']),
    p('tr', 'pide-dough', 'Pide dough', 'Pide hamuru', 'bakery', '🫓', 2, 29, ['gluten'], ['pide']),
    p('tr', 'baklava', 'Baklava', 'Baklava', 'desserts', '🍯', 5, 29, ['gluten', 'nuts', 'milk'], []),
    p('tr', 'sutlac', 'Rice pudding', 'Sütlaç', 'desserts', '🍮', 3, null, ['milk'], ['sutlac']),
  ],
};

const mediterranean: Pack = {
  id: 'mediterranean',
  department: 'kitchen',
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
  department: 'kitchen',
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
    item('it', 'mozzarella', 'kitchen', {
      en: 'Mozzarella', tr: 'Mozzarella', cat: 'dairy', emoji: '🧀',
      shelf: { opened: d(3) }, keep: 'chilled', contains: ['milk'], aliases: ['mozz'],
    }),
    p('it', 'tiramisu', 'Tiramisu', 'Tiramisu', 'desserts', '🍰', 2, null, ['eggs', 'milk', 'gluten'], []),
    p('it', 'panna-cotta', 'Panna cotta', 'Panna cotta', 'desserts', '🍮', 3, null, ['milk'], []),
  ],
};

const pub: Pack = {
  id: 'pub',
  department: 'kitchen',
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

/** Opened packs, tins and jars: shelf life once opened, best before unless it's perishable. */
const dryStore: Pack = {
  id: 'drystore',
  department: 'kitchen',
  emoji: '🫙',
  names: { en: 'Dry store', tr: 'Kuru depo' },
  blurb: { en: 'Opened packs, tins and jars', tr: 'Açılmış paket, konserve ve kavanoz' },
  products: [
    item('dry', 'flour', 'kitchen', { en: 'Plain flour', tr: 'Un', cat: 'dry', emoji: '🌾', shelf: { opened: mo(3) }, date: 'bestBefore', keep: 'ambient', contains: ['gluten'], aliases: ['flour'] }),
    item('dry', 'rice', 'kitchen', { en: 'Basmati rice', tr: 'Basmati pirinç', cat: 'dry', emoji: '🍚', shelf: { opened: mo(6) }, date: 'bestBefore', keep: 'ambient', aliases: ['rice', 'pirinc'] }),
    item('dry', 'pasta', 'kitchen', { en: 'Dried pasta', tr: 'Kuru makarna', cat: 'dry', emoji: '🍝', shelf: { opened: mo(6) }, date: 'bestBefore', keep: 'ambient', contains: ['gluten'], aliases: ['spaghetti', 'penne'] }),
    item('dry', 'bulgur', 'kitchen', { en: 'Bulgur wheat', tr: 'Bulgur', cat: 'dry', emoji: '🌾', shelf: { opened: mo(3) }, date: 'bestBefore', keep: 'ambient', contains: ['gluten'] }),
    item('dry', 'olive-oil', 'kitchen', { en: 'Olive oil', tr: 'Zeytinyağı', cat: 'dry', emoji: '🫒', shelf: { opened: mo(3) }, date: 'bestBefore', keep: 'ambient', aliases: ['oil', 'zeytinyagi'] }),
    item('dry', 'soy-sauce', 'kitchen', { en: 'Soy sauce', tr: 'Soya sosu', cat: 'dry', emoji: '🥫', shelf: { opened: mo(3) }, date: 'bestBefore', keep: 'ambient', contains: ['soya', 'gluten'], aliases: ['soy', 'soya'] }),
    item('dry', 'pomegranate', 'kitchen', { en: 'Pomegranate molasses', tr: 'Nar ekşisi', cat: 'dry', emoji: '🫙', shelf: { opened: mo(6) }, date: 'bestBefore', keep: 'ambient', aliases: ['molasses', 'nar eksisi'] }),
    item('dry', 'chilli-flakes', 'kitchen', { en: 'Chilli flakes', tr: 'Pul biber', cat: 'dry', emoji: '🌶️', shelf: { opened: mo(6) }, date: 'bestBefore', keep: 'ambient', aliases: ['pul biber', 'chilli'] }),
    item('dry', 'cumin', 'kitchen', { en: 'Ground cumin', tr: 'Kimyon', cat: 'dry', emoji: '🧂', shelf: { opened: mo(6) }, date: 'bestBefore', keep: 'ambient', aliases: ['cumin', 'kimyon'] }),
    item('dry', 'paprika', 'kitchen', { en: 'Smoked paprika', tr: 'Füme toz biber', cat: 'dry', emoji: '🫑', shelf: { opened: mo(6) }, date: 'bestBefore', keep: 'ambient', aliases: ['paprika', 'toz biber'] }),
    item('dry', 'sumac', 'kitchen', { en: 'Sumac', tr: 'Sumak', cat: 'dry', emoji: '🍂', shelf: { opened: mo(6) }, date: 'bestBefore', keep: 'ambient', aliases: ['sumak'] }),
    item('dry', 'oregano', 'kitchen', { en: 'Dried oregano', tr: 'Kuru kekik', cat: 'dry', emoji: '🌿', shelf: { opened: mo(6) }, date: 'bestBefore', keep: 'ambient', aliases: ['oregano', 'kekik'] }),
    item('dry', 'sunflower-oil', 'kitchen', { en: 'Sunflower oil', tr: 'Ayçiçek yağı', cat: 'dry', emoji: '🌻', shelf: { opened: mo(3) }, date: 'bestBefore', keep: 'ambient', aliases: ['frying oil', 'veg oil', 'aycicek yagi'] }),
    item('dry', 'breadcrumbs', 'kitchen', { en: 'Breadcrumbs', tr: 'Galeta unu', cat: 'dry', emoji: '🍞', shelf: { opened: w(4) }, date: 'bestBefore', keep: 'ambient', contains: ['gluten'], aliases: ['crumbs', 'panko', 'galeta'] }),
    item('dry', 'mayonnaise', 'kitchen', { en: 'Mayonnaise', tr: 'Mayonez', cat: 'dry', emoji: '🥚', shelf: { opened: w(8) }, date: 'bestBefore', keep: 'chilled', contains: ['eggs', 'mustard'], aliases: ['mayo'] }),
    item('dry', 'tomatoes-tin', 'kitchen', { en: 'Chopped tomatoes (tin)', tr: 'Konserve domates', cat: 'dry', emoji: '🥫', shelf: { opened: d(2) }, keep: 'chilled', aliases: ['tinned tomatoes', 'chopped tomatoes', 'domates'] }),
  ],
};

const bar: Pack = {
  id: 'bar',
  department: 'bar',
  emoji: '🍸',
  names: { en: 'Bar', tr: 'Bar' },
  blurb: { en: 'Milk, syrups, garnishes and batches', tr: 'Süt, şurup, garnitür ve kokteyl bazı' },
  products: [
    // Milk & alternatives: once opened, use by, keep chilled.
    item('bar', 'whole-milk', 'bar', { en: 'Whole milk', tr: 'Tam yağlı süt', cat: 'milk', emoji: '🥛', shelf: { opened: d(3) }, contains: ['milk'], aliases: ['milk', 'full fat', 'sut'] }),
    item('bar', 'semi-milk', 'bar', { en: 'Semi-skimmed milk', tr: 'Yarım yağlı süt', cat: 'milk', emoji: '🥛', shelf: { opened: d(3) }, contains: ['milk'], aliases: ['semi'] }),
    item('bar', 'oat-milk', 'bar', { en: 'Oat milk', tr: 'Yulaf sütü', cat: 'milk', emoji: '🌾', shelf: { opened: d(7) }, contains: ['gluten'], aliases: ['oat', 'oatly', 'yulaf'] }),
    item('bar', 'almond-milk', 'bar', { en: 'Almond milk', tr: 'Badem sütü', cat: 'milk', emoji: '🥛', shelf: { opened: d(5) }, contains: ['nuts'], aliases: ['almond', 'badem'] }),
    item('bar', 'soya-milk', 'bar', { en: 'Soya milk', tr: 'Soya sütü', cat: 'milk', emoji: '🫘', shelf: { opened: d(5) }, contains: ['soya'], aliases: ['soy milk', 'soya'] }),
    item('bar', 'double-cream', 'bar', { en: 'Double cream', tr: 'Krema', cat: 'milk', emoji: '🥛', shelf: { opened: d(3) }, contains: ['milk'], aliases: ['cream', 'krema'] }),
    // Syrups
    item('bar', 'sugar-syrup', 'bar', { en: 'Sugar syrup', tr: 'Şeker şurubu', cat: 'syrups', emoji: '🍯', shelf: { chilled: w(4) }, aliases: ['simple syrup', 'gomme', 'seker surubu'] }),
    item('bar', 'honey-syrup', 'bar', { en: 'Honey syrup', tr: 'Bal şurubu', cat: 'syrups', emoji: '🍯', shelf: { chilled: w(2) }, aliases: ['honey', 'bal surubu'] }),
    item('bar', 'vanilla-syrup', 'bar', { en: 'Vanilla syrup', tr: 'Vanilya şurubu', cat: 'syrups', emoji: '🍦', shelf: { opened: w(6) }, date: 'bestBefore', keep: 'ambient', aliases: ['vanilla', 'vanilya'] }),
    item('bar', 'grenadine', 'bar', { en: 'Grenadine', tr: 'Grenadin', cat: 'syrups', emoji: '🍒', shelf: { opened: w(6) }, date: 'bestBefore', keep: 'ambient', aliases: ['grenadin'] }),
    item('bar', 'orgeat', 'bar', { en: 'Orgeat', tr: 'Badem şurubu', cat: 'syrups', emoji: '🌰', shelf: { opened: w(4) }, date: 'bestBefore', keep: 'chilled', contains: ['nuts'], aliases: ['almond syrup'] }),
    // Juices & purées
    item('bar', 'lime-juice', 'bar', { en: 'Lime juice', tr: 'Lime suyu', cat: 'juices', emoji: '🍋', shelf: { chilled: h(24) }, aliases: ['lime', 'fresh lime', 'misket limonu'] }),
    item('bar', 'lemon-juice', 'bar', { en: 'Lemon juice', tr: 'Limon suyu', cat: 'juices', emoji: '🍋', shelf: { chilled: h(24) }, aliases: ['lemon', 'limon'] }),
    item('bar', 'orange-juice', 'bar', { en: 'Orange juice', tr: 'Portakal suyu', cat: 'juices', emoji: '🍊', shelf: { chilled: d(2) }, aliases: ['oj', 'orange', 'portakal'] }),
    item('bar', 'passion-puree', 'bar', { en: 'Passion fruit purée', tr: 'Çarkıfelek püresi', cat: 'juices', emoji: '🥭', shelf: { opened: d(5), frozen: d(29) }, def: 'opened', aliases: ['passion fruit', 'passion', 'carkifelek'] }),
    item('bar', 'strawberry-puree', 'bar', { en: 'Strawberry purée', tr: 'Çilek püresi', cat: 'juices', emoji: '🍓', shelf: { chilled: d(3), frozen: d(29) }, aliases: ['strawberry', 'cilek'] }),
    // Garnishes
    item('bar', 'lime-wedges', 'bar', { en: 'Lime wedges', tr: 'Lime dilimleri', cat: 'garnish', emoji: '🍋', shelf: { chilled: d(1) }, aliases: ['limes', 'wedges'] }),
    item('bar', 'lemon-slices', 'bar', { en: 'Lemon slices', tr: 'Limon dilimleri', cat: 'garnish', emoji: '🍋', shelf: { chilled: d(1) }, aliases: ['lemons', 'lemon wheels'] }),
    item('bar', 'orange-twists', 'bar', { en: 'Orange twists', tr: 'Portakal kabuğu', cat: 'garnish', emoji: '🍊', shelf: { chilled: d(2) }, aliases: ['twists', 'orange peel'] }),
    item('bar', 'mint', 'bar', { en: 'Mint', tr: 'Nane', cat: 'garnish', emoji: '🌿', shelf: { chilled: d(2) }, aliases: ['mint sprigs', 'nane'] }),
    item('bar', 'cherries', 'bar', { en: 'Cocktail cherries', tr: 'Kokteyl kirazı', cat: 'garnish', emoji: '🍒', shelf: { opened: mo(3) }, date: 'bestBefore', keep: 'chilled', contains: ['sulphites'], aliases: ['cherries', 'kiraz'] }),
    item('bar', 'olives', 'bar', { en: 'Olives', tr: 'Zeytin', cat: 'garnish', emoji: '🫒', shelf: { opened: w(3) }, keep: 'chilled', aliases: ['zeytin'] }),
    // Cocktail batches
    item('bar', 'espresso-batch', 'bar', { en: 'Espresso martini batch', tr: 'Espresso martini bazı', cat: 'batches', emoji: '🍸', shelf: { chilled: d(2) }, aliases: ['espresso martini', 'espresso'] }),
    item('bar', 'negroni-batch', 'bar', { en: 'Negroni batch', tr: 'Negroni bazı', cat: 'batches', emoji: '🥃', shelf: { chilled: w(4) }, contains: ['sulphites'], aliases: ['negroni'] }),
    item('bar', 'margarita-batch', 'bar', { en: 'Margarita batch', tr: 'Margarita bazı', cat: 'batches', emoji: '🍹', shelf: { chilled: d(2) }, aliases: ['margarita', 'marg'] }),
    item('bar', 'passion-batch', 'bar', { en: 'Passion fruit martini batch', tr: 'Passion martini bazı', cat: 'batches', emoji: '🍸', shelf: { chilled: d(3) }, aliases: ['pornstar', 'passion martini'] }),
    item('bar', 'sangria', 'bar', { en: 'Sangria', tr: 'Sangria', cat: 'batches', emoji: '🍷', shelf: { chilled: d(2) }, contains: ['sulphites'] }),
    // Bar dry store
    item('bar', 'coffee-beans', 'bar', { en: 'Coffee beans', tr: 'Kahve çekirdeği', cat: 'bardry', emoji: '☕', shelf: { opened: w(4) }, date: 'bestBefore', keep: 'ambient', aliases: ['coffee', 'beans', 'kahve'] }),
    item('bar', 'matcha', 'bar', { en: 'Matcha powder', tr: 'Matcha tozu', cat: 'bardry', emoji: '🍵', shelf: { opened: mo(2) }, date: 'bestBefore', keep: 'ambient', aliases: ['matcha'] }),
    item('bar', 'hot-chocolate', 'bar', { en: 'Hot chocolate powder', tr: 'Sıcak çikolata tozu', cat: 'bardry', emoji: '🍫', shelf: { opened: mo(3) }, date: 'bestBefore', keep: 'ambient', contains: ['milk', 'soya'], aliases: ['hot chocolate', 'cikolata'] }),
    // Other drinks
    item('bar', 'cold-brew', 'bar', { en: 'Cold brew coffee', tr: 'Soğuk demleme kahve', cat: 'drinks', emoji: '☕', shelf: { chilled: w(1) }, aliases: ['cold brew'] }),
    item('bar', 'iced-tea', 'bar', { en: 'Iced tea', tr: 'Buzlu çay', cat: 'drinks', emoji: '🧊', shelf: { chilled: d(3) }, aliases: ['ice tea', 'buzlu cay'] }),
    item('bar', 'lemonade', 'bar', { en: 'Homemade lemonade', tr: 'Ev yapımı limonata', cat: 'drinks', emoji: '🍋', shelf: { chilled: d(3) }, aliases: ['lemonade', 'limonata'] }),
    item('bar', 'kombucha', 'bar', { en: 'Kombucha', tr: 'Kombu çayı', cat: 'drinks', emoji: '🫖', shelf: { opened: d(3) }, keep: 'chilled', aliases: ['kombu'] }),
  ],
};

export const PACKS: Pack[] = [turkish, mediterranean, italian, pub, dryStore, bar];
export const PACK_BY_ID = Object.fromEntries(PACKS.map((pk) => [pk.id, pk])) as Record<string, Pack>;
export const DEMO_PACKS = ['turkish', 'mediterranean', 'italian', 'drystore', 'bar'];

export function packsFor(ws: Department): Pack[] {
  return PACKS.filter((pk) => pk.department === ws);
}

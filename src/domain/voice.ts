import type { Lang, StorageKind } from './types';

/**
 * Turns what a chef said ("chicken salad, two") into a product, a quantity
 * and (optionally) a storage type. Matching is against the kitchen's own
 * product list and nicknames, never free text, and the result is always shown
 * for confirmation before anything prints.
 */

export interface VoiceProduct {
  id: string;
  /** Every name the product goes by: translations and nicknames. */
  names: string[];
}

export interface VoiceResult {
  transcript: string;
  productId: string | null;
  quantity: number;
  quantityHeard: boolean;
  storage: StorageKind | null;
  confidence: number;
  alternatives: string[];
}

const TR_FOLD: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', i̇: 'i', ö: 'o', ş: 's', ü: 'u' };

export function fold(s: string, lang: Lang): string {
  return s
    .toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : 'en-GB')
    .replace(/[çğıöşü]|i̇/g, (c) => TR_FOLD[c] ?? c)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokens(s: string, lang: Lang): string[] {
  const f = fold(s, lang);
  return f ? f.split(' ') : [];
}

const NUMBERS: Record<Lang, Record<string, number>> = {
  en: {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, fifteen: 15, twenty: 20, couple: 2, pair: 2, dozen: 12,
  },
  tr: {
    bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10,
    yirmi: 20,
  },
};

/** Words speech engines write instead of a number ("chicken salad to"). Only trusted at the edges. */
const WEAK_NUMBERS: Record<Lang, Record<string, number>> = {
  en: { to: 2, too: 2, for: 4, won: 1, tree: 3, free: 3 },
  tr: {},
};

const FILLERS: Record<Lang, Set<string>> = {
  en: new Set([
    'print', 'prints', 'printing', 'label', 'labels', 'sticker', 'stickers', 'please', 'milo',
    'can', 'could', 'would', 'you', 'give', 'me', 'us', 'i', 'need', 'want', 'some', 'of', 'the',
    'a', 'an', 'make', 'lets', 'hey', 'ok', 'okay', 'x', 'times', 'copies', 'copy', 'and', 'thanks',
    'new', 'bottle', 'bottles', 'jar', 'jars', 'pack', 'packet', 'carton', 'just',
  ]),
  tr: new Set([
    'yazdir', 'bas', 'etiket', 'etiketi', 'etiketler', 'etiketleri', 'lutfen', 'milo', 'tane',
    'adet', 'bana', 'icin', 'misin', 'mi', 'tamam', 'hey', 'sagol', 've',
    'yeni', 'sise', 'siseyi', 'kavanoz', 'kavanozu', 'paket', 'paketi', 'kutu', 'kutuyu', 'simdi',
  ]),
};

const STORAGE_WORDS: Record<Lang, Record<string, StorageKind>> = {
  en: {
    frozen: 'frozen', freezer: 'frozen', freeze: 'frozen',
    defrosted: 'defrosted', defrost: 'defrosted', defrosting: 'defrosted', thawed: 'defrosted', thaw: 'defrosted',
    chilled: 'chilled', fridge: 'chilled', chill: 'chilled',
    opened: 'opened', open: 'opened', opening: 'opened',
  },
  tr: {
    donmus: 'frozen', dondurulmus: 'frozen', dondurucu: 'frozen', derin: 'frozen',
    cozulmus: 'defrosted', cozdurulmus: 'defrosted', cozulen: 'defrosted',
    soguk: 'chilled', sogukta: 'chilled', buzdolabi: 'chilled', sogutulmus: 'chilled',
    acilmis: 'opened', acik: 'opened', acildi: 'opened', actim: 'opened', acilan: 'opened',
  },
};

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/** How alike two words are, 0 to 1. Tolerates plurals, Turkish suffixes and small mishearings. */
export function wordSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 3 || b.length < 3) return 0;
  let cp = 0;
  while (cp < a.length && cp < b.length && a[cp] === b[cp]) cp++;
  const shorter = Math.min(a.length, b.length);
  // Whole word followed by a suffix ("şiş" → "şişten", "sauce" → "sauces").
  const prefix = cp === shorter ? 0.85 : cp >= 4 && cp >= shorter * 0.8 ? 0.9 : 0;
  const edit = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  return Math.max(prefix, edit);
}

function scoreName(spoken: string[], name: string[]): number {
  if (!name.length || !spoken.length) return 0;
  let recall = 0;
  for (const n of name) {
    const best = Math.max(...spoken.map((s) => wordSimilarity(n, s)));
    // Words that only look a bit alike ("shish" vs "chicken") earn nothing.
    recall += best >= 0.75 ? best : 0;
  }
  recall /= name.length;
  let precision = 0;
  for (const s of spoken) if (Math.max(...name.map((n) => wordSimilarity(n, s))) >= 0.75) precision++;
  precision /= spoken.length;
  return 0.7 * recall + 0.3 * precision;
}

export function parseVoiceCommand(
  transcript: string,
  lang: Lang,
  products: VoiceProduct[],
): VoiceResult {
  const raw = tokens(transcript, lang);
  let quantity = 1;
  let quantityHeard = false;
  let storage: StorageKind | null = null;

  // 1. Strong numbers: digits and number words anywhere.
  const content: string[] = [];
  for (const t of raw) {
    const n = /^\d{1,2}$/.test(t) ? Number(t) : NUMBERS[lang][t];
    if (n && !quantityHeard) {
      quantity = n;
      quantityHeard = true;
      continue;
    }
    const st = STORAGE_WORDS[lang][t];
    if (st) {
      storage = st;
      continue;
    }
    if (FILLERS[lang].has(t)) continue;
    content.push(t);
  }

  // 2. Weak numbers ("to", "for") only at the very start or end, and never "for me".
  if (!quantityHeard && content.length > 1) {
    const weak = WEAK_NUMBERS[lang];
    const last = content[content.length - 1];
    const lastIdx = raw.lastIndexOf(last);
    const followedByMe = ['me', 'us'].includes(raw[lastIdx + 1] ?? '');
    if (weak[last] && !followedByMe) {
      quantity = weak[last];
      quantityHeard = true;
      content.pop();
    } else if (weak[content[0]]) {
      quantity = weak[content[0]];
      quantityHeard = true;
      content.shift();
    }
  }
  // Leftover connector words.
  const spoken = content.filter((t) => !['for', 'to', 'too'].includes(t));

  // 3. Best product across every name it goes by.
  const scored = products
    .map((p) => ({
      id: p.id,
      score: Math.max(0, ...p.names.map((n) => scoreName(spoken, tokens(n, lang)))),
    }))
    .sort((a, b) => b.score - a.score);

  const top = scored[0];
  const MIN = 0.55;
  if (!top || top.score < MIN) {
    return { transcript, productId: null, quantity, quantityHeard, storage, confidence: top?.score ?? 0, alternatives: scored.filter((s) => s.score >= 0.35).slice(0, 3).map((s) => s.id) };
  }
  const close = scored.filter((s) => s.id !== top.id && s.score >= top.score - 0.08 && s.score >= MIN);
  return {
    transcript,
    productId: top.id,
    quantity: Math.min(quantity, 50),
    quantityHeard,
    storage,
    confidence: top.score,
    alternatives: close.slice(0, 2).map((s) => s.id),
  };
}

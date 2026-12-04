import { describe, expect, it } from 'vitest';
import { isDryStore } from '../data/categories';
import { PACKS } from '../data/packs';
import { allergenMap } from '../domain/allergens';
import { STORAGE_ORDER } from '../domain/shelfLife';
import type { Product } from '../domain/types';
import { HELP_TOPICS, matchTopic } from '../support/helpBook';
import { dropDefrosted } from './migrate';

const product = (shelfLife: Product['shelfLife'], defaultStorage: Product['defaultStorage']): Product => ({
  id: 'p',
  department: 'kitchen',
  name: 'Lamb shish',
  categoryId: 'meat',
  emoji: '🍢',
  shelfLife,
  defaultStorage,
  allergens: allergenMap([]),
  aliases: [],
});

describe('storage options: Chiller, Frozen and Dry Store', () => {
  it('offers no Defrosted, anywhere a product is set up or printed', () => {
    expect(STORAGE_ORDER).toEqual(['chilled', 'frozen', 'opened']);
  });

  it('starter menus have no Defrosted shelf lives', () => {
    const products = PACKS.flatMap((p) => p.products);
    expect(products.filter((p) => p.shelfLife.defrosted || p.defaultStorage === 'defrosted').map((p) => p.id)).toEqual([]);
    // Frozen dishes still have their freezer shelf life.
    expect(products.some((p) => p.shelfLife.frozen)).toBe(true);
  });

  it('knows the Dry Store tiles in both workspaces', () => {
    expect(isDryStore('dry')).toBe(true);
    expect(isDryStore('bardry')).toBe(true);
    expect(isDryStore('meat')).toBe(false);
    expect(isDryStore(undefined)).toBe(false);
  });
});

describe('saved products from before, with Defrosted', () => {
  const day = (amount: number) => ({ amount, unit: 'days' as const });
  const hours24 = { amount: 24, unit: 'hours' as const };

  it('drops Defrosted and keeps the rest', () => {
    const [p] = dropDefrosted({ products: [product({ chilled: day(2), frozen: day(29), defrosted: hours24 }, 'chilled')] }).products;
    expect(p.shelfLife).toEqual({ chilled: day(2), frozen: day(29) });
    expect(p.defaultStorage).toBe('chilled');
  });

  it('moves a Defrosted default to the first storage left', () => {
    const [p] = dropDefrosted({ products: [product({ frozen: day(29), defrosted: hours24 }, 'defrosted')] }).products;
    expect(p.shelfLife).toEqual({ frozen: day(29) });
    expect(p.defaultStorage).toBe('frozen');
  });

  it('keeps a Defrosted-only product printable, as Chiller', () => {
    const [p] = dropDefrosted({ products: [product({ defrosted: hours24 }, 'defrosted')] }).products;
    expect(p.shelfLife).toEqual({ chilled: hours24 });
    expect(p.defaultStorage).toBe('chilled');
  });

  it('leaves everything else alone', () => {
    const untouched = product({ opened: day(90) }, 'opened');
    const state = { products: [untouched], labels: ['kept'] };
    const after = dropDefrosted(state);
    expect(after.products[0]).toBe(untouched);
    expect(after.labels).toBe(state.labels);
  });
});

describe('help for these settings', () => {
  it.each([
    ['How do I change the label size?', 'en'],
    ['Where do I set the label size?', 'en'],
    ['Etiket boyutunu nasıl değiştiririm?', 'tr'],
  ] as const)('“%s” points to Label settings', (q, lang) => {
    const topic = matchTopic(q, lang);
    expect(topic?.id).toBe('label-size');
    expect(topic?.body[lang]).toMatch(lang === 'en' ? /Settings → Label settings → Label size/ : /Ayarlar → Etiket ayarları → Etiket boyutu/);
  });

  it('a defrosting question says there are no Defrosted labels', () => {
    const topic = matchTopic('Can I print a defrosted label?', 'en');
    expect(topic?.id).toBe('storage');
    expect(topic?.body.en).toMatch(/Chiller.*Frozen.*Dry Store/);
    expect(topic?.body.en).toMatch(/doesn’t print Defrosted labels/);
  });

  it('no topic still sends people to the Printer screen for the size', () => {
    for (const t of HELP_TOPICS) expect(`${t.body.en} ${t.body.tr}`, t.id).not.toMatch(/Printer → Label size|Yazıcı → Etiket boyutu/);
  });
});

import { describe, expect, it } from 'vitest';
import { DEMO_STAFF } from '../data/demo';
import { PACK_BY_ID } from '../data/packs';
import { migrateV1, type V1State } from './migrate';

const NOW = Date.UTC(2026, 10, 25, 9, 15);

function v1(demo: boolean): V1State {
  return {
    onboarded: true,
    settings: {
      kitchenName: 'Anatolia Grill',
      lang: 'tr',
      labelSize: '40x40',
      showAllergens: true,
      useByRule: 'exact',
      timeZone: 'Europe/London',
      managerPin: '1234',
    },
    products: [
      {
        id: 'tr-lamb-shish',
        name: 'Lamb shish',
        names: { en: 'Lamb shish', tr: 'Kuzu şiş' },
        categoryId: 'fish',
        emoji: '🍢',
        shelfLife: { chilled: { amount: 2, unit: 'days' } },
        defaultStorage: 'chilled',
        allergens: {},
        aliases: [],
      },
    ],
    staff: [
      { id: 'st-ak', name: 'Ayşe Kaya', initials: 'AK', color: '#86d65c' },
      { id: 'st-x', name: 'New Cook', initials: 'NC', color: '#5ec4f2' },
    ],
    activeStaffId: 'st-ak',
    labels: [
      {
        id: 'K7TA',
        productId: 'tr-lamb-shish',
        productName: 'Kuzu şiş',
        productNames: { en: 'Lamb shish', tr: 'Kuzu şiş' },
        emoji: '🍢',
        categoryId: 'soups',
        storage: 'chilled',
        preppedAt: NOW - 3_600_000,
        useBy: NOW + 86_400_000,
        staffId: 'st-ak',
        staffInitials: 'AK',
        allergens: [],
        showAllergens: true,
        quantity: 1,
        createdAt: NOW - 3_600_000,
        reprints: [],
        status: 'printed',
        demo,
      },
    ],
    usage: { 'tr-lamb-shish': 4 },
    packs: ['turkish'],
  };
}

describe('saved data from version 1', () => {
  it('keeps the kitchen, adds departments, new categories and English names', () => {
    const s = migrateV1(v1(false), NOW);
    expect(s.products[0]).toMatchObject({ department: 'kitchen', categoryId: 'meat' });
    expect(s.labels[0]).toMatchObject({ department: 'kitchen', categoryId: 'prep', dateKind: 'useBy', productName: 'Lamb shish' });
    expect(s.settings.labelSize).toBe('40x30');
    expect('managerPin' in s.settings).toBe(false);
    expect(s.usage['tr-lamb-shish']).toBe(4);
  });

  it('gives everyone a role and a PIN, and makes sure there is a manager and a bar team', () => {
    const s = migrateV1(v1(false), NOW);
    const ayse = s.staff.find((x) => x.id === 'st-ak')!;
    const demoAyse = DEMO_STAFF.find((x) => x.id === 'st-ak')!;
    expect(ayse).toMatchObject({ role: demoAyse.role, pin: demoAyse.pin });
    expect(s.staff.find((x) => x.id === 'st-x')).toMatchObject({ role: 'kitchen', pin: '0000' });
    expect(s.staff.some((x) => x.role === 'manager')).toBe(true);
    expect(s.staff.some((x) => x.role === 'bar')).toBe(true);
  });

  it('logs everyone out and opens in the kitchen', () => {
    const s = migrateV1(v1(false), NOW);
    expect(s.activeStaffId).toBeNull();
    expect(s.workspace).toBe('kitchen');
  });

  it('adds the Dry store and Bar menus to a demo kitchen only', () => {
    const plain = migrateV1(v1(false), NOW);
    expect(plain.packs).toEqual(['turkish']);
    expect(plain.demo).toBe(false);

    const demo = migrateV1(v1(true), NOW);
    expect(demo.demo).toBe(true);
    expect(demo.packs).toEqual(['turkish', 'drystore', 'bar']);
    expect(demo.products.filter((p) => p.department === 'bar')).toHaveLength(PACK_BY_ID.bar.products.length);
    expect(demo.labels.some((l) => l.department === 'bar')).toBe(true);
    expect(new Set(demo.labels.map((l) => l.id)).size).toBe(demo.labels.length);
  });
});

import { describe, expect, it } from 'vitest';
import { TEMPLATE, computeQty, generatePackingList, missingTemplateItems, packingProgress, rescaleItems, groupByCategory, packingToText } from './packing';

const item = (key: string) => TEMPLATE.find((t) => t.key === key)!;

describe('computeQty', () => {
  it('scales per-day items by days and caps them (laundry assumption)', () => {
    expect(computeQty(item('underwear'), { type: 'city', days: 3, travellers: 1 })).toBe(3);
    expect(computeQty(item('underwear'), { type: 'city', days: 20, travellers: 1 })).toBe(8);
  });
  it('multiplies "each" items by travellers', () => {
    expect(computeQty(item('underwear'), { type: 'city', days: 3, travellers: 4 })).toBe(12);
    expect(computeQty(item('id'), { type: 'city', days: 3, travellers: 3 })).toBe(3);
  });
  it('shares trip-scope items (one per N people, rounded up)', () => {
    expect(computeQty(item('firstaid'), { type: 'city', days: 2, travellers: 6 })).toBe(1);
    expect(computeQty(item('firstaid'), { type: 'city', days: 2, travellers: 7 })).toBe(2);
    expect(computeQty(item('tickets'), { type: 'city', days: 2, travellers: 9 })).toBe(1);
  });
  it('respects the minimum for very short trips and never returns 0', () => {
    expect(computeQty(item('underwear'), { type: 'city', days: 1, travellers: 1 })).toBe(2);
    expect(computeQty(item('tshirts'), { type: 'city', days: 0, travellers: 0 })).toBeGreaterThanOrEqual(1);
  });
});

describe('generatePackingList', () => {
  const base = { days: 5, travellers: 2 };
  it('picks type-specific items', () => {
    const sea = generatePackingList('t', { ...base, type: 'sea' }, 'pl').map((i) => i.templateKey);
    const biz = generatePackingList('t', { ...base, type: 'business' }, 'pl').map((i) => i.templateKey);
    expect(sea).toContain('swimwear');
    expect(sea).not.toContain('suit');
    expect(biz).toContain('suit');
    expect(biz).not.toContain('swimwear');
  });
  it('depends on duration', () => {
    const short = generatePackingList('t', { type: 'city', days: 2, travellers: 1 }, 'en').map((i) => i.templateKey);
    const long = generatePackingList('t', { type: 'city', days: 10, travellers: 1 }, 'en').map((i) => i.templateKey);
    expect(short).not.toContain('detergent');
    expect(long).toContain('detergent');
  });
  it('localises names and keeps unique ids and increasing order', () => {
    const pl = generatePackingList('t', { ...base, type: 'city' }, 'pl');
    const en = generatePackingList('t', { ...base, type: 'city' }, 'en');
    expect(pl.find((i) => i.templateKey === 'underwear')!.name).toBe('Bielizna');
    expect(en.find((i) => i.templateKey === 'underwear')!.name).toBe('Underwear');
    expect(new Set(pl.map((i) => i.id)).size).toBe(pl.length);
    expect(pl.map((i) => i.order)).toEqual(pl.map((_, i) => i));
  });
});

describe('rescaleItems', () => {
  it('updates auto quantities, skips manual ones, keeps packed items that no longer apply', () => {
    const list = generatePackingList('t', { type: 'mountains', days: 3, travellers: 1 }, 'en');
    const socks = list.find((i) => i.templateKey === 'underwear')!;
    const manual = list.find((i) => i.templateKey === 'tshirts')!;
    manual.qtyManual = true;
    manual.qty = 9;
    const boots = list.find((i) => i.templateKey === 'boots')!;
    boots.packed = true;
    const fleece = list.find((i) => i.templateKey === 'fleece')!;
    const { updated, removedIds } = rescaleItems(list, { type: 'sea', days: 6, travellers: 2 });
    expect(updated.find((i) => i.id === socks.id)!.qty).toBe(12);
    expect(updated.find((i) => i.id === manual.id)).toBeUndefined();
    expect(removedIds).toContain(fleece.id);
    expect(removedIds).not.toContain(boots.id);
  });
});

describe('missingTemplateItems / progress / grouping', () => {
  it('returns only what is missing', () => {
    const p = { type: 'city' as const, days: 4, travellers: 2 };
    const list = generatePackingList('t', p, 'en');
    expect(missingTemplateItems('t', list, p, 'en')).toHaveLength(0);
    const without = list.filter((i) => i.templateKey !== 'umbrella');
    const missing = missingTemplateItems('t', without, p, 'en');
    expect(missing.map((i) => i.templateKey)).toEqual(['umbrella']);
    expect(missing[0].order).toBeGreaterThan(Math.max(...without.map((i) => i.order)));
  });
  it('computes progress', () => {
    const list = generatePackingList('t', { type: 'city', days: 2, travellers: 1 }, 'en');
    list.slice(0, 4).forEach((i) => (i.packed = true));
    const p = packingProgress(list);
    expect(p.packed).toBe(4);
    expect(p.ratio).toBeCloseTo(4 / list.length);
    expect(packingProgress([]).ratio).toBe(0);
  });
  it('groups by category and renders text', () => {
    const list = generatePackingList('t', { type: 'city', days: 2, travellers: 2 }, 'en');
    list[0].packed = true;
    const groups = groupByCategory(list);
    expect(groups[0].category).toBe('documents');
    const text = packingToText('Trip', list, (c) => c);
    expect(text).toContain('DOCUMENTS');
    expect(text).toContain('[x] ID card / passport x2');
  });
});

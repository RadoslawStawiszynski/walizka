import { describe, expect, it } from 'vitest';
import { balances, convertMinor, formatMoney, parseMoney, settle, splitEqual, totalsByCategory } from './budget';
import type { Expense, Traveller } from './types';

const people: Traveller[] = [
  { id: 'a', name: 'A' },
  { id: 'b', name: 'B' },
  { id: 'c', name: 'C' },
];
const exp = (p: Partial<Expense>): Expense => ({
  id: Math.random().toString(),
  tripId: 't',
  title: 'x',
  category: 'food',
  amountMinor: 0,
  currency: 'PLN',
  paidBy: 'a',
  splitAmong: ['a', 'b', 'c'],
  createdAt: 0,
  ...p,
});

describe('money helpers', () => {
  it('parses user input in both decimal styles', () => {
    expect(parseMoney('12,50')).toBe(1250);
    expect(parseMoney('12.5')).toBe(1250);
    expect(parseMoney(' 3 500 ')).toBe(350000);
    expect(parseMoney('12.999')).toBeNaN();
    expect(parseMoney('abc')).toBeNaN();
    expect(parseMoney('-5')).toBeNaN();
  });
  it('converts with the fixed demo table', () => {
    expect(convertMinor(10000, 'EUR', 'PLN')).toBe(42500);
    expect(convertMinor(42500, 'PLN', 'EUR')).toBe(10000);
    expect(convertMinor(123, 'PLN', 'PLN')).toBe(123);
  });
  it('formats currency', () => {
    expect(formatMoney(1250, 'PLN', 'en-GB')).toContain('12.50');
  });
});

describe('splitEqual', () => {
  it('always sums to the total', () => {
    for (const total of [0, 1, 100, 1000, 9999, 12345]) {
      for (const parts of [1, 2, 3, 7]) {
        expect(splitEqual(total, parts).reduce((s, x) => s + x, 0)).toBe(total);
      }
    }
  });
  it('gives the extra cents to the first people', () => {
    expect(splitEqual(100, 3)).toEqual([34, 33, 33]);
    expect(splitEqual(5, 0)).toEqual([]);
  });
});

describe('balances and settle', () => {
  it('computes who owes whom', () => {
    const b = balances([exp({ amountMinor: 3000, paidBy: 'a' })], people, 'PLN');
    expect(b.find((x) => x.travellerId === 'a')).toMatchObject({ paid: 3000, share: 1000, net: 2000 });
    expect(b.find((x) => x.travellerId === 'b')!.net).toBe(-1000);
    const transfers = settle(b);
    expect(transfers).toHaveLength(2);
    expect(transfers.every((t) => t.to === 'a')).toBe(true);
    expect(transfers.reduce((s, t) => s + t.amountMinor, 0)).toBe(2000);
  });
  it('supports partial splits and mixed currencies; nets always sum to zero', () => {
    const list = [
      exp({ amountMinor: 10001, paidBy: 'b', splitAmong: ['a', 'b'] }),
      exp({ amountMinor: 2500, currency: 'EUR', paidBy: 'c', splitAmong: ['a', 'b', 'c'] }),
    ];
    const b = balances(list, people, 'PLN');
    expect(b.reduce((s, x) => s + x.net, 0)).toBe(0);
    const after = new Map(b.map((x) => [x.travellerId, x.net]));
    for (const t of settle(b)) {
      after.set(t.from, after.get(t.from)! + t.amountMinor);
      after.set(t.to, after.get(t.to)! - t.amountMinor);
    }
    expect([...after.values()].every((v) => v === 0)).toBe(true);
  });
  it('is settled when nothing was spent', () => {
    expect(settle(balances([], people, 'PLN'))).toEqual([]);
  });
  it('ignores split members who left the trip', () => {
    const b = balances([exp({ amountMinor: 1000, paidBy: 'a', splitAmong: ['a', 'ghost'] })], people, 'PLN');
    expect(b.find((x) => x.travellerId === 'a')!.share).toBe(1000);
  });
});

describe('totalsByCategory', () => {
  it('converts and groups', () => {
    const t = totalsByCategory([exp({ amountMinor: 1000, category: 'food' }), exp({ amountMinor: 100, currency: 'EUR', category: 'food' })], 'PLN');
    expect(t.find((x) => x.category === 'food')!.minor).toBe(1425);
    expect(t.find((x) => x.category === 'lodging')!.minor).toBe(0);
  });
});

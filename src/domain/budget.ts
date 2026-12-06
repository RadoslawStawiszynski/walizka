import type { Currency, Expense, ExpenseCategory, Traveller } from './types';
import { EXPENSE_CATEGORIES } from './types';

/**
 * Fixed demo exchange table: value of one major unit in PLN.
 * Deliberately static: the app makes no network calls, so results are reproducible.
 */
export const RATES_TO_PLN: Record<Currency, number> = { PLN: 1, EUR: 4.25 };

/** Convert minor units between currencies, rounding to the nearest minor unit. */
export function convertMinor(amountMinor: number, from: Currency, to: Currency): number {
  if (from === to) return amountMinor;
  return Math.round((amountMinor * RATES_TO_PLN[from]) / RATES_TO_PLN[to]);
}

/** "12,50" / "12.50" / "12" -> 1250. Returns NaN on garbage. */
export function parseMoney(input: string): number {
  const s = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * 100);
}

export function formatMoney(minor: number, currency: Currency, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(minor / 100);
}

/**
 * Split `totalMinor` into `parts` integer shares that always add up exactly.
 * The remainder is handed out one minor unit at a time from the first share.
 */
export function splitEqual(totalMinor: number, parts: number): number[] {
  if (parts <= 0) return [];
  const base = Math.trunc(totalMinor / parts);
  let rest = totalMinor - base * parts;
  return Array.from({ length: parts }, () => {
    if (rest > 0) {
      rest -= 1;
      return base + 1;
    }
    return base;
  });
}

export function totalIn(expenses: readonly Expense[], currency: Currency): number {
  return expenses.reduce((s, e) => s + convertMinor(e.amountMinor, e.currency, currency), 0);
}

export function totalsByCategory(expenses: readonly Expense[], currency: Currency): { category: ExpenseCategory; minor: number }[] {
  return EXPENSE_CATEGORIES.map((category) => ({
    category,
    minor: totalIn(
      expenses.filter((e) => e.category === category),
      currency,
    ),
  }));
}

export interface Balance {
  travellerId: string;
  paid: number;
  share: number;
  /** paid - share. Positive: the group owes this person. */
  net: number;
}

/**
 * Who paid how much vs. who consumed how much, in `currency`.
 * Each expense is converted once, then split with `splitEqual`, so shares sum to the converted total.
 */
export function balances(expenses: readonly Expense[], travellers: readonly Traveller[], currency: Currency): Balance[] {
  const map = new Map<string, Balance>(travellers.map((t) => [t.id, { travellerId: t.id, paid: 0, share: 0, net: 0 }]));
  for (const e of expenses) {
    const total = convertMinor(e.amountMinor, e.currency, currency);
    const payer = map.get(e.paidBy);
    if (payer) payer.paid += total;
    const among = e.splitAmong.filter((id) => map.has(id));
    const shares = splitEqual(total, among.length);
    among.forEach((id, idx) => {
      map.get(id)!.share += shares[idx];
    });
  }
  const out = [...map.values()];
  for (const b of out) b.net = b.paid - b.share;
  return out;
}

export interface Transfer {
  from: string;
  to: string;
  amountMinor: number;
}

/** Greedy settlement: few transfers, each debtor pays the biggest creditor first. */
export function settle(bal: readonly Balance[]): Transfer[] {
  const debtors = bal.filter((b) => b.net < 0).map((b) => ({ id: b.travellerId, left: -b.net }));
  const creditors = bal.filter((b) => b.net > 0).map((b) => ({ id: b.travellerId, left: b.net }));
  debtors.sort((a, b) => b.left - a.left);
  creditors.sort((a, b) => b.left - a.left);
  const out: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].left, creditors[j].left);
    if (amount > 0) out.push({ from: debtors[i].id, to: creditors[j].id, amountMinor: amount });
    debtors[i].left -= amount;
    creditors[j].left -= amount;
    if (debtors[i].left === 0) i++;
    if (creditors[j].left === 0) j++;
  }
  return out;
}

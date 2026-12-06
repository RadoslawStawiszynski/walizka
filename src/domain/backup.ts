import { z } from 'zod';
import { CURRENCIES, EXPENSE_CATEGORIES, PACK_CATEGORIES, TRIP_TYPES } from './types';
import type { Snapshot } from './types';

export const BACKUP_VERSION = 1;

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const tripS = z.object({
  id: z.string().min(1),
  name: z.string(),
  destination: z.string(),
  startDate: iso,
  endDate: iso,
  type: z.enum(TRIP_TYPES),
  travellers: z.array(z.object({ id: z.string().min(1), name: z.string() })).min(1),
  budgetMinor: z.number().int().nonnegative().optional(),
  createdAt: z.number(),
});
const itemS = z.object({
  id: z.string().min(1),
  tripId: z.string().min(1),
  name: z.string(),
  category: z.enum(PACK_CATEGORIES),
  qty: z.number().int().positive(),
  packed: z.boolean(),
  order: z.number(),
  templateKey: z.string().optional(),
  qtyManual: z.boolean().optional(),
});
const activityS = z.object({
  id: z.string().min(1),
  tripId: z.string().min(1),
  day: iso,
  time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  title: z.string(),
  note: z.string().optional(),
  order: z.number(),
});
const expenseS = z.object({
  id: z.string().min(1),
  tripId: z.string().min(1),
  title: z.string(),
  category: z.enum(EXPENSE_CATEGORIES),
  amountMinor: z.number().int(),
  currency: z.enum(CURRENCIES),
  paidBy: z.string(),
  splitAmong: z.array(z.string()),
  createdAt: z.number(),
});

export const backupSchema = z.object({
  app: z.literal('walizka'),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.string().optional(),
  trips: z.array(tripS),
  items: z.array(itemS),
  activities: z.array(activityS),
  expenses: z.array(expenseS),
});

export function serializeBackup(s: Snapshot, now: Date = new Date()): string {
  return JSON.stringify({ app: 'walizka', version: BACKUP_VERSION, exportedAt: now.toISOString(), ...s }, null, 2);
}

export type ParseResult = { ok: true; snapshot: Snapshot } | { ok: false; error: string };

/** Validates untrusted JSON and drops rows that point at a trip that is not in the file. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'json' };
  }
  const res = backupSchema.safeParse(raw);
  if (!res.success) return { ok: false, error: 'schema' };
  const { trips, items, activities, expenses } = res.data;
  const ids = new Set(trips.map((t) => t.id));
  return {
    ok: true,
    snapshot: {
      trips,
      items: items.filter((i) => ids.has(i.tripId)),
      activities: activities.filter((a) => ids.has(a.tripId)),
      expenses: expenses.filter((e) => ids.has(e.tripId)),
    },
  };
}

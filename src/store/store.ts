import { create } from 'zustand';
import type { Repo, Table } from '../db/repo';
import { newId } from '../domain/ids';
import { clampDay } from '../domain/trip';
import { generatePackingList, missingTemplateItems, rescaleItems } from '../domain/packing';
import { tripDays } from '../domain/dates';
import { reorderGroup, stepGroup } from '../domain/reorder';
import type {
  Activity,
  Currency,
  Expense,
  ExpenseCategory,
  Lang,
  PackCategory,
  PackingItem,
  Snapshot,
  Trip,
  TripType,
} from '../domain/types';

export interface TripInput {
  name: string;
  destination: string;
  startDate: string;
  endDate: string;
  type: TripType;
  /** Existing travellers keep their id (so expenses stay attached); new ones have none. */
  travellers: { id?: string; name: string }[];
  budgetMinor?: number;
}

export interface ItemInput {
  name: string;
  category: PackCategory;
  qty: number;
}

export interface ActivityInput {
  day: string;
  time?: string;
  title: string;
  note?: string;
}

export interface ExpenseInput {
  title: string;
  category: ExpenseCategory;
  amountMinor: number;
  currency: Currency;
  paidBy: string;
  splitAmong: string[];
}

export interface WalizkaState extends Snapshot {
  ready: boolean;
  persistError: string | null;

  hydrate(): Promise<void>;

  createTrip(input: TripInput, lang: Lang): string;
  updateTrip(id: string, input: TripInput, lang: Lang): void;
  deleteTrip(id: string): void;

  addItem(tripId: string, input: ItemInput): void;
  updateItem(id: string, patch: Partial<ItemInput>): void;
  toggleItem(id: string): void;
  deleteItem(id: string): void;
  reorderItems(tripId: string, category: PackCategory, activeId: string, overId: string): void;
  stepItem(tripId: string, id: string, dir: -1 | 1): void;
  addMissingItems(tripId: string, lang: Lang): number;
  uncheckAll(tripId: string): void;

  addActivity(tripId: string, input: ActivityInput): void;
  updateActivity(id: string, input: ActivityInput): void;
  deleteActivity(id: string): void;
  reorderActivities(tripId: string, day: string, activeId: string, overId: string): void;
  stepActivity(tripId: string, id: string, dir: -1 | 1): void;

  addExpense(tripId: string, input: ExpenseInput): void;
  updateExpense(id: string, input: ExpenseInput): void;
  deleteExpense(id: string): void;

  replaceAll(s: Snapshot): void;
  clearAll(): void;
  snapshot(): Snapshot;
  /** Resolves when all pending writes have reached the repo. */
  flush(): Promise<void>;
}

type Puts = Partial<{ [T in Table]: Snapshot[T] }>;
type Removes = Partial<Record<Table, string[]>>;

const TABLES: Table[] = ['trips', 'items', 'activities', 'expenses'];

export function createWalizkaStore(repo: Repo) {
  let chain: Promise<unknown> = Promise.resolve();

  return create<WalizkaState>()((set, get) => {
    const enqueue = (job: () => Promise<void>) => {
      chain = chain.then(job).catch((e: unknown) => set({ persistError: e instanceof Error ? e.message : String(e) }));
    };

    /** Apply a change in memory first (instant UI), then write the same delta to the repo in order. */
    const commit = (next: Partial<Snapshot>, puts: Puts = {}, removes: Removes = {}) => {
      set(next);
      enqueue(async () => {
        for (const t of TABLES) {
          const rows = puts[t];
          if (rows && rows.length) await repo.put(t, rows as never);
          const ids = removes[t];
          if (ids && ids.length) await repo.remove(t, ids);
        }
      });
    };

    const upsert = <T extends { id: string }>(list: readonly T[], rows: readonly T[]): T[] => {
      const map = new Map(rows.map((r) => [r.id, r]));
      const out = list.map((x) => map.get(x.id) ?? x);
      for (const r of rows) if (!list.some((x) => x.id === r.id)) out.push(r);
      return out;
    };

    const nextOrder = (rows: readonly { order: number }[]) => rows.reduce((m, r) => Math.max(m, r.order), -1) + 1;

    const buildTraveller = (t: { id?: string; name: string }) => ({ id: t.id ?? newId(), name: t.name.trim() });

    return {
      trips: [],
      items: [],
      activities: [],
      expenses: [],
      ready: false,
      persistError: null,

      async hydrate() {
        const data = await repo.loadAll();
        set({ ...data, ready: true });
      },

      createTrip(input, lang) {
        const trip: Trip = {
          id: newId(),
          name: input.name.trim(),
          destination: input.destination.trim(),
          startDate: input.startDate,
          endDate: input.endDate,
          type: input.type,
          travellers: input.travellers.map(buildTraveller),
          budgetMinor: input.budgetMinor,
          createdAt: Date.now(),
        };
        const items = generatePackingList(trip.id, { type: trip.type, days: tripDays(trip.startDate, trip.endDate), travellers: trip.travellers.length }, lang);
        commit({ trips: [...get().trips, trip], items: [...get().items, ...items] }, { trips: [trip], items });
        return trip.id;
      },

      updateTrip(id, input, lang) {
        const old = get().trips.find((t) => t.id === id);
        if (!old) return;
        const trip: Trip = {
          ...old,
          name: input.name.trim(),
          destination: input.destination.trim(),
          startDate: input.startDate,
          endDate: input.endDate,
          type: input.type,
          travellers: input.travellers.map(buildTraveller),
          budgetMinor: input.budgetMinor,
        };
        const params = { type: trip.type, days: tripDays(trip.startDate, trip.endDate), travellers: trip.travellers.length };

        // Packing: rescale template items; add template items that the new type/duration needs.
        const tripItems = get().items.filter((i) => i.tripId === id);
        const { updated, removedIds } = rescaleItems(tripItems, params);
        const afterRescale = upsert(tripItems, updated).filter((i) => !removedIds.includes(i.id));
        const added = old.type !== trip.type || old.startDate !== trip.startDate || old.endDate !== trip.endDate
          ? missingTemplateItems(id, afterRescale, params, lang).filter((i) => {
              // Only auto-add what the *change* introduced, never resurrect items the user deleted on purpose.
              const oldParams = { type: old.type, days: tripDays(old.startDate, old.endDate), travellers: old.travellers.length };
              return !generatePackingList(id, oldParams, lang).some((o) => o.templateKey === i.templateKey);
            })
          : [];

        // Expenses: drop removed travellers from splits; reassign payer if they left.
        const alive = new Set(trip.travellers.map((t) => t.id));
        const expUpdated: Expense[] = [];
        for (const e of get().expenses.filter((x) => x.tripId === id)) {
          const splitAmong = e.splitAmong.filter((s) => alive.has(s));
          const paidBy = alive.has(e.paidBy) ? e.paidBy : trip.travellers[0].id;
          if (splitAmong.length !== e.splitAmong.length || paidBy !== e.paidBy) {
            expUpdated.push({ ...e, splitAmong: splitAmong.length ? splitAmong : [paidBy], paidBy });
          }
        }

        // Activities: keep everything, but pull days that fell outside the new range back inside.
        const actUpdated: Activity[] = [];
        for (const a of get().activities.filter((x) => x.tripId === id)) {
          const day = clampDay(a.day, trip.startDate, trip.endDate);
          if (day !== a.day) actUpdated.push({ ...a, day });
        }

        commit(
          {
            trips: get().trips.map((t) => (t.id === id ? trip : t)),
            items: [...get().items.filter((i) => !removedIds.includes(i.id)).map((i) => updated.find((u) => u.id === i.id) ?? i), ...added],
            expenses: upsert(get().expenses, expUpdated),
            activities: upsert(get().activities, actUpdated),
          },
          { trips: [trip], items: [...updated, ...added], expenses: expUpdated, activities: actUpdated },
          { items: removedIds },
        );
      },

      deleteTrip(id) {
        const s = get();
        commit(
          {
            trips: s.trips.filter((t) => t.id !== id),
            items: s.items.filter((i) => i.tripId !== id),
            activities: s.activities.filter((a) => a.tripId !== id),
            expenses: s.expenses.filter((e) => e.tripId !== id),
          },
          {},
          {
            trips: [id],
            items: s.items.filter((i) => i.tripId === id).map((i) => i.id),
            activities: s.activities.filter((a) => a.tripId === id).map((a) => a.id),
            expenses: s.expenses.filter((e) => e.tripId === id).map((e) => e.id),
          },
        );
      },

      addItem(tripId, input) {
        const item: PackingItem = {
          id: newId(),
          tripId,
          name: input.name.trim(),
          category: input.category,
          qty: input.qty,
          packed: false,
          order: nextOrder(get().items.filter((i) => i.tripId === tripId)),
        };
        commit({ items: [...get().items, item] }, { items: [item] });
      },

      updateItem(id, patch) {
        const old = get().items.find((i) => i.id === id);
        if (!old) return;
        const item: PackingItem = {
          ...old,
          ...patch,
          name: patch.name !== undefined ? patch.name.trim() : old.name,
          qtyManual: patch.qty !== undefined && patch.qty !== old.qty ? true : old.qtyManual,
        };
        commit({ items: upsert(get().items, [item]) }, { items: [item] });
      },

      toggleItem(id) {
        const old = get().items.find((i) => i.id === id);
        if (!old) return;
        const item = { ...old, packed: !old.packed };
        commit({ items: upsert(get().items, [item]) }, { items: [item] });
      },

      deleteItem(id) {
        commit({ items: get().items.filter((i) => i.id !== id) }, {}, { items: [id] });
      },

      reorderItems(tripId, category, activeId, overId) {
        const group = get().items.filter((i) => i.tripId === tripId && i.category === category);
        const changed = reorderGroup(group, activeId, overId);
        if (changed.length) commit({ items: upsert(get().items, changed) }, { items: changed });
      },

      stepItem(tripId, id, dir) {
        const it = get().items.find((i) => i.id === id);
        if (!it) return;
        const group = get().items.filter((i) => i.tripId === tripId && i.category === it.category);
        const changed = stepGroup(group, id, dir);
        if (changed.length) commit({ items: upsert(get().items, changed) }, { items: changed });
      },

      addMissingItems(tripId, lang) {
        const trip = get().trips.find((t) => t.id === tripId);
        if (!trip) return 0;
        const params = { type: trip.type, days: tripDays(trip.startDate, trip.endDate), travellers: trip.travellers.length };
        const added = missingTemplateItems(tripId, get().items.filter((i) => i.tripId === tripId), params, lang);
        if (added.length) commit({ items: [...get().items, ...added] }, { items: added });
        return added.length;
      },

      uncheckAll(tripId) {
        const changed = get().items.filter((i) => i.tripId === tripId && i.packed).map((i) => ({ ...i, packed: false }));
        if (changed.length) commit({ items: upsert(get().items, changed) }, { items: changed });
      },

      addActivity(tripId, input) {
        const a: Activity = {
          id: newId(),
          tripId,
          day: input.day,
          time: input.time || undefined,
          title: input.title.trim(),
          note: input.note?.trim() || undefined,
          order: nextOrder(get().activities.filter((x) => x.tripId === tripId && x.day === input.day)),
        };
        commit({ activities: [...get().activities, a] }, { activities: [a] });
      },

      updateActivity(id, input) {
        const old = get().activities.find((a) => a.id === id);
        if (!old) return;
        const movedDay = old.day !== input.day;
        const a: Activity = {
          ...old,
          day: input.day,
          time: input.time || undefined,
          title: input.title.trim(),
          note: input.note?.trim() || undefined,
          order: movedDay ? nextOrder(get().activities.filter((x) => x.tripId === old.tripId && x.day === input.day)) : old.order,
        };
        commit({ activities: upsert(get().activities, [a]) }, { activities: [a] });
      },

      deleteActivity(id) {
        commit({ activities: get().activities.filter((a) => a.id !== id) }, {}, { activities: [id] });
      },

      reorderActivities(tripId, day, activeId, overId) {
        const group = get().activities.filter((a) => a.tripId === tripId && a.day === day);
        const changed = reorderGroup(group, activeId, overId);
        if (changed.length) commit({ activities: upsert(get().activities, changed) }, { activities: changed });
      },

      stepActivity(tripId, id, dir) {
        const a = get().activities.find((x) => x.id === id);
        if (!a) return;
        const group = get().activities.filter((x) => x.tripId === tripId && x.day === a.day);
        const changed = stepGroup(group, id, dir);
        if (changed.length) commit({ activities: upsert(get().activities, changed) }, { activities: changed });
      },

      addExpense(tripId, input) {
        const e: Expense = { id: newId(), tripId, ...input, title: input.title.trim(), createdAt: Date.now() };
        commit({ expenses: [...get().expenses, e] }, { expenses: [e] });
      },

      updateExpense(id, input) {
        const old = get().expenses.find((e) => e.id === id);
        if (!old) return;
        const e: Expense = { ...old, ...input, title: input.title.trim() };
        commit({ expenses: upsert(get().expenses, [e]) }, { expenses: [e] });
      },

      deleteExpense(id) {
        commit({ expenses: get().expenses.filter((e) => e.id !== id) }, {}, { expenses: [id] });
      },

      replaceAll(s) {
        set({ trips: s.trips, items: s.items, activities: s.activities, expenses: s.expenses });
        enqueue(() => repo.replaceAll(s));
      },

      clearAll() {
        get().replaceAll({ trips: [], items: [], activities: [], expenses: [] });
      },

      snapshot() {
        const { trips, items, activities, expenses } = get();
        return { trips, items, activities, expenses };
      },

      flush: () => chain.then(() => undefined),
    };
  });
}

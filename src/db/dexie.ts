import Dexie, { type EntityTable } from 'dexie';
import type { Activity, Expense, PackingItem, Snapshot, Trip } from '../domain/types';
import type { Repo, Table } from './repo';

class WalizkaDB extends Dexie {
  trips!: EntityTable<Trip, 'id'>;
  items!: EntityTable<PackingItem, 'id'>;
  activities!: EntityTable<Activity, 'id'>;
  expenses!: EntityTable<Expense, 'id'>;

  constructor(name = 'walizka') {
    super(name);
    this.version(1).stores({
      trips: 'id, startDate',
      items: 'id, tripId',
      activities: 'id, tripId',
      expenses: 'id, tripId',
    });
  }
}

export function createDexieRepo(name?: string): Repo & { db: WalizkaDB } {
  const db = new WalizkaDB(name);
  const table = (t: Table) => db[t] as unknown as Dexie.Table<{ id: string }, string>;
  return {
    db,
    async loadAll() {
      const [trips, items, activities, expenses] = await Promise.all([
        db.trips.toArray(),
        db.items.toArray(),
        db.activities.toArray(),
        db.expenses.toArray(),
      ]);
      return { trips, items, activities, expenses };
    },
    async put(t, rows) {
      await table(t).bulkPut(rows as { id: string }[]);
    },
    async remove(t, ids) {
      await table(t).bulkDelete(ids);
    },
    async replaceAll(s: Snapshot) {
      await db.transaction('rw', db.trips, db.items, db.activities, db.expenses, async () => {
        await Promise.all([db.trips.clear(), db.items.clear(), db.activities.clear(), db.expenses.clear()]);
        await Promise.all([
          db.trips.bulkPut(s.trips),
          db.items.bulkPut(s.items),
          db.activities.bulkPut(s.activities),
          db.expenses.bulkPut(s.expenses),
        ]);
      });
    },
  };
}

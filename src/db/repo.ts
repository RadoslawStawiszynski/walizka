import type { Snapshot } from '../domain/types';

export type Table = keyof Snapshot;

/** Persistence port. The store only knows this interface; Dexie is one adapter, memory another (tests). */
export interface Repo {
  loadAll(): Promise<Snapshot>;
  put<T extends Table>(table: T, rows: Snapshot[T]): Promise<void>;
  remove(table: Table, ids: string[]): Promise<void>;
  replaceAll(s: Snapshot): Promise<void>;
}

export function createMemoryRepo(initial?: Partial<Snapshot>): Repo & { dump(): Snapshot } {
  const data: Snapshot = { trips: [], items: [], activities: [], expenses: [], ...initial };
  const clone = <T,>(v: T): T => structuredClone(v);
  return {
    async loadAll() {
      return clone(data);
    },
    async put(table, rows) {
      const list = data[table] as { id: string }[];
      for (const row of rows as { id: string }[]) {
        const i = list.findIndex((r) => r.id === row.id);
        if (i >= 0) list[i] = clone(row);
        else list.push(clone(row));
      }
    },
    async remove(table, ids) {
      const set = new Set(ids);
      (data[table] as unknown as { id: string }[]) = (data[table] as { id: string }[]).filter((r) => !set.has(r.id));
    },
    async replaceAll(s) {
      Object.assign(data, clone(s));
    },
    dump: () => clone(data),
  };
}

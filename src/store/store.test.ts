import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryRepo } from '../db/repo';
import { createDexieRepo } from '../db/dexie';
import { createWalizkaStore, type TripInput } from './store';

const input = (over: Partial<TripInput> = {}): TripInput => ({
  name: 'Test',
  destination: 'Zakopane',
  startDate: '2026-07-01',
  endDate: '2026-07-04',
  type: 'mountains',
  travellers: [{ name: 'Ala' }, { name: 'Bob' }],
  ...over,
});

describe('store', () => {
  let repo: ReturnType<typeof createMemoryRepo>;
  let store: ReturnType<typeof createWalizkaStore>;
  beforeEach(() => {
    repo = createMemoryRepo();
    store = createWalizkaStore(repo);
  });

  it('creates a trip with a generated packing list and persists it', async () => {
    const id = store.getState().createTrip(input(), 'pl');
    const s = store.getState();
    expect(s.trips).toHaveLength(1);
    expect(s.items.length).toBeGreaterThan(15);
    expect(s.items.every((i) => i.tripId === id)).toBe(true);
    await s.flush();
    expect(repo.dump().trips).toHaveLength(1);
    expect(repo.dump().items).toHaveLength(s.items.length);
  });

  it('hydrates from the repo', async () => {
    store.getState().createTrip(input(), 'en');
    await store.getState().flush();
    const fresh = createWalizkaStore(repo);
    expect(fresh.getState().ready).toBe(false);
    await fresh.getState().hydrate();
    expect(fresh.getState().ready).toBe(true);
    expect(fresh.getState().trips[0].name).toBe('Test');
  });

  it('toggles items, tracks manual quantity edits, deletes', async () => {
    const id = store.getState().createTrip(input(), 'en');
    const first = store.getState().items[0];
    store.getState().toggleItem(first.id);
    expect(store.getState().items.find((i) => i.id === first.id)!.packed).toBe(true);
    store.getState().updateItem(first.id, { qty: 7 });
    expect(store.getState().items.find((i) => i.id === first.id)).toMatchObject({ qty: 7, qtyManual: true });
    store.getState().updateItem(first.id, { name: '  Renamed ' });
    expect(store.getState().items.find((i) => i.id === first.id)!.name).toBe('Renamed');
    store.getState().deleteItem(first.id);
    await store.getState().flush();
    expect(repo.dump().items.some((i) => i.id === first.id)).toBe(false);
    store.getState().addItem(id, { name: 'Lampa', category: 'gear', qty: 2 });
    const added = store.getState().items.at(-1)!;
    expect(added.order).toBeGreaterThan(Math.max(...store.getState().items.slice(0, -1).map((i) => i.order)));
  });

  it('rescales the list when the trip changes and keeps manual edits', () => {
    const id = store.getState().createTrip(input(), 'en');
    const sockBefore = store.getState().items.find((i) => i.templateKey === 'underwear')!;
    const tee = store.getState().items.find((i) => i.templateKey === 'tshirts')!;
    store.getState().updateItem(tee.id, { qty: 11 });
    const trip = store.getState().trips[0];
    store.getState().updateTrip(
      id,
      input({ travellers: [...trip.travellers, { name: 'Cyd' }], endDate: '2026-07-07' }),
      'en',
    );
    const after = store.getState().items.find((i) => i.id === sockBefore.id)!;
    expect(after.qty).toBeGreaterThan(sockBefore.qty);
    expect(store.getState().items.find((i) => i.id === tee.id)!.qty).toBe(11);
  });

  it('adds new type items on type change but does not resurrect deleted ones', () => {
    const id = store.getState().createTrip(input({ type: 'city' }), 'en');
    const umbrella = store.getState().items.find((i) => i.templateKey === 'umbrella')!;
    store.getState().deleteItem(umbrella.id);
    store.getState().updateTrip(id, input({ type: 'sea' }), 'en');
    const keys = store.getState().items.map((i) => i.templateKey);
    expect(keys).toContain('swimwear');
    expect(keys).not.toContain('umbrella');
  });

  it('cleans expenses and clamps activities when travellers/dates change', () => {
    const id = store.getState().createTrip(input(), 'en');
    const [a, b] = store.getState().trips[0].travellers;
    store.getState().addExpense(id, { title: 'Dinner', category: 'food', amountMinor: 9000, currency: 'PLN', paidBy: b.id, splitAmong: [a.id, b.id] });
    store.getState().addActivity(id, { day: '2026-07-04', title: 'Last day' });
    store.getState().updateTrip(id, input({ endDate: '2026-07-02', travellers: [{ id: a.id, name: 'Ala' }] }), 'en');
    const e = store.getState().expenses[0];
    expect(e.paidBy).toBe(a.id);
    expect(e.splitAmong).toEqual([a.id]);
    expect(store.getState().activities[0].day).toBe('2026-07-02');
  });

  it('reorders items within a category', () => {
    const id = store.getState().createTrip(input(), 'en');
    const clothes = () => store.getState().items.filter((i) => i.category === 'clothes').sort((x, y) => x.order - y.order);
    const [first, second] = clothes();
    store.getState().reorderItems(id, 'clothes', second.id, first.id);
    expect(clothes()[0].id).toBe(second.id);
    store.getState().stepItem(id, second.id, 1);
    expect(clothes()[1].id).toBe(second.id);
  });

  it('manages the itinerary: add, move across days, reorder, delete', () => {
    const id = store.getState().createTrip(input(), 'en');
    store.getState().addActivity(id, { day: '2026-07-01', title: 'A', time: '09:00' });
    store.getState().addActivity(id, { day: '2026-07-01', title: 'B' });
    const [a, b] = store.getState().activities;
    store.getState().reorderActivities(id, '2026-07-01', b.id, a.id);
    const day1 = () => store.getState().activities.filter((x) => x.day === '2026-07-01').sort((x, y) => x.order - y.order).map((x) => x.title);
    expect(day1()).toEqual(['B', 'A']);
    store.getState().updateActivity(a.id, { day: '2026-07-02', title: 'A', note: ' hi ' });
    expect(day1()).toEqual(['B']);
    expect(store.getState().activities.find((x) => x.id === a.id)).toMatchObject({ day: '2026-07-02', note: 'hi', time: undefined });
    store.getState().deleteActivity(b.id);
    expect(store.getState().activities).toHaveLength(1);
  });

  it('deletes a trip with everything attached', async () => {
    const id = store.getState().createTrip(input(), 'en');
    store.getState().addActivity(id, { day: '2026-07-01', title: 'A' });
    store.getState().addExpense(id, { title: 'x', category: 'food', amountMinor: 100, currency: 'EUR', paidBy: store.getState().trips[0].travellers[0].id, splitAmong: [store.getState().trips[0].travellers[0].id] });
    store.getState().deleteTrip(id);
    await store.getState().flush();
    expect(repo.dump()).toEqual({ trips: [], items: [], activities: [], expenses: [] });
  });

  it('addMissingItems restores what was deleted', () => {
    const id = store.getState().createTrip(input(), 'en');
    const it = store.getState().items.find((i) => i.templateKey === 'poles')!;
    store.getState().deleteItem(it.id);
    expect(store.getState().addMissingItems(id, 'en')).toBe(1);
    expect(store.getState().addMissingItems(id, 'en')).toBe(0);
  });

  it('replaceAll and clearAll reach the repo', async () => {
    store.getState().createTrip(input(), 'en');
    await store.getState().flush();
    const snap = store.getState().snapshot();
    store.getState().clearAll();
    await store.getState().flush();
    expect(repo.dump().trips).toHaveLength(0);
    store.getState().replaceAll(snap);
    await store.getState().flush();
    expect(repo.dump().trips).toHaveLength(1);
  });

  it('surfaces persistence errors instead of failing silently', async () => {
    const bad = createMemoryRepo();
    bad.put = async () => {
      throw new Error('disk full');
    };
    const s = createWalizkaStore(bad);
    s.getState().createTrip(input(), 'en');
    await s.getState().flush();
    expect(s.getState().persistError).toBe('disk full');
  });
});

describe('dexie repo (IndexedDB)', () => {
  it('persists and reloads through the real adapter', async () => {
    const name = `walizka-test-${Math.random()}`;
    const s1 = createWalizkaStore(createDexieRepo(name));
    s1.getState().createTrip(input(), 'pl');
    const n = s1.getState().items.length;
    s1.getState().toggleItem(s1.getState().items[0].id);
    await s1.getState().flush();
    const s2 = createWalizkaStore(createDexieRepo(name));
    await s2.getState().hydrate();
    expect(s2.getState().trips).toHaveLength(1);
    expect(s2.getState().items).toHaveLength(n);
    expect(s2.getState().items.filter((i) => i.packed)).toHaveLength(1);
  });
});

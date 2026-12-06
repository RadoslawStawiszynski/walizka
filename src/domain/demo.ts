import type { Activity, Expense, Lang, Snapshot, Trip } from './types';
import { addDays, todayISO, tripDays } from './dates';
import { generatePackingList } from './packing';
import { newId } from './ids';

interface DemoTrip {
  name: Record<Lang, string>;
  destination: string;
  type: Trip['type'];
  startOffset: number;
  length: number;
  names: string[];
  budget: number;
  packedRatio: number;
  plan: { dayIndex: number; time?: string; title: Record<Lang, string>; note?: Record<Lang, string> }[];
  expenses: { title: Record<Lang, string>; category: Expense['category']; amount: number; currency: Expense['currency']; payer: number; split: number[] }[];
}

const DEMOS: DemoTrip[] = [
  {
    name: { pl: 'Weekend w Tatrach', en: 'Weekend in the Tatras' },
    destination: 'Zakopane',
    type: 'mountains',
    startOffset: 9,
    length: 4,
    names: ['Radek', 'Ola'],
    budget: 220000,
    packedRatio: 0.45,
    plan: [
      { dayIndex: 0, time: '09:00', title: { pl: 'Dojazd i zakwaterowanie', en: 'Arrival and check-in' } },
      { dayIndex: 0, time: '15:00', title: { pl: 'Spacer po Krupówkach', en: 'Stroll down Krupówki' } },
      { dayIndex: 1, time: '07:30', title: { pl: 'Szlak nad Morskie Oko', en: 'Trail to Morskie Oko' }, note: { pl: 'Wyjść wcześnie, parking zapełnia się do 8:00.', en: 'Leave early, the car park fills up by 8:00.' } },
      { dayIndex: 2, time: '10:00', title: { pl: 'Termy Chochołowskie', en: 'Chochołów thermal baths' } },
      { dayIndex: 3, time: '11:00', title: { pl: 'Oscypki na drogę i powrót', en: 'Oscypek cheese for the road, then home' } },
    ],
    expenses: [
      { title: { pl: 'Nocleg (3 noce)', en: 'Lodging (3 nights)' }, category: 'lodging', amount: 138000, currency: 'PLN', payer: 0, split: [0, 1] },
      { title: { pl: 'Paliwo', en: 'Fuel' }, category: 'transport', amount: 31050, currency: 'PLN', payer: 1, split: [0, 1] },
      { title: { pl: 'Kolacja w bacówce', en: 'Dinner at a mountain hut' }, category: 'food', amount: 16990, currency: 'PLN', payer: 0, split: [0, 1] },
    ],
  },
  {
    name: { pl: 'Lizbona na luzie', en: 'Lisbon, unhurried' },
    destination: 'Lizbona',
    type: 'city',
    startOffset: 41,
    length: 5,
    names: ['Radek', 'Ola', 'Kuba'],
    budget: 450000,
    packedRatio: 0,
    plan: [
      { dayIndex: 0, time: '13:30', title: { pl: 'Tramwaj 28 i Alfama', en: 'Tram 28 and Alfama' } },
      { dayIndex: 1, time: '10:00', title: { pl: 'Belém: klasztor i pastéis de nata', en: 'Belém: monastery and pastéis de nata' } },
      { dayIndex: 3, time: '09:00', title: { pl: 'Jednodniowa wycieczka do Sintry', en: 'Day trip to Sintra' } },
    ],
    expenses: [
      { title: { pl: 'Loty (3 osoby)', en: 'Flights (3 people)' }, category: 'transport', amount: 142500, currency: 'PLN', payer: 0, split: [0, 1, 2] },
      { title: { pl: 'Apartament', en: 'Apartment' }, category: 'lodging', amount: 78000, currency: 'EUR', payer: 1, split: [0, 1, 2] },
    ],
  },
  {
    name: { pl: 'Chorwackie wakacje', en: 'Croatian summer' },
    destination: 'Makarska',
    type: 'sea',
    startOffset: -64,
    length: 9,
    names: ['Radek', 'Ola', 'Kuba', 'Marta'],
    budget: 900000,
    packedRatio: 1,
    plan: [
      { dayIndex: 1, time: '10:00', title: { pl: 'Plaża Nugal', en: 'Nugal beach' } },
      { dayIndex: 4, time: '08:30', title: { pl: 'Rejs na wyspę Brač', en: 'Boat trip to Brač' } },
    ],
    expenses: [
      { title: { pl: 'Dom wakacyjny', en: 'Holiday house' }, category: 'lodging', amount: 112000, currency: 'EUR', payer: 2, split: [0, 1, 2, 3] },
      { title: { pl: 'Zakupy spożywcze', en: 'Groceries' }, category: 'food', amount: 31233, currency: 'EUR', payer: 0, split: [0, 1, 2, 3] },
      { title: { pl: 'Bilety na rejs', en: 'Boat tickets' }, category: 'activities', amount: 24000, currency: 'EUR', payer: 3, split: [0, 1, 3] },
    ],
  },
];

/** Sample data with dates relative to `today`, so countdowns always look alive. */
export function buildDemo(lang: Lang, today: string = todayISO(), now = Date.now()): Snapshot {
  const snap: Snapshot = { trips: [], items: [], activities: [], expenses: [] };
  DEMOS.forEach((d, di) => {
    const start = addDays(today, d.startOffset);
    const end = addDays(start, d.length - 1);
    const trip: Trip = {
      id: newId(),
      name: d.name[lang],
      destination: d.destination,
      startDate: start,
      endDate: end,
      type: d.type,
      travellers: d.names.map((name) => ({ id: newId(), name })),
      budgetMinor: d.budget,
      createdAt: now - di,
    };
    snap.trips.push(trip);

    const items = generatePackingList(trip.id, { type: trip.type, days: tripDays(start, end), travellers: trip.travellers.length }, lang);
    const toPack = Math.round(items.length * d.packedRatio);
    items.forEach((it, i) => (it.packed = i < toPack));
    snap.items.push(...items);

    const perDay = new Map<number, number>();
    for (const p of d.plan) {
      const order = perDay.get(p.dayIndex) ?? 0;
      perDay.set(p.dayIndex, order + 1);
      const a: Activity = { id: newId(), tripId: trip.id, day: addDays(start, p.dayIndex), time: p.time, title: p.title[lang], note: p.note?.[lang], order };
      snap.activities.push(a);
    }
    d.expenses.forEach((e, i) => {
      snap.expenses.push({
        id: newId(),
        tripId: trip.id,
        title: e.title[lang],
        category: e.category,
        amountMinor: e.amount,
        currency: e.currency,
        paidBy: trip.travellers[e.payer].id,
        splitAmong: e.split.map((k) => trip.travellers[k].id),
        createdAt: now - i,
      });
    });
  });
  return snap;
}

/** Merge demo rows into the user's existing data (used by "load sample data"). */
export function mergeSnapshots(a: Snapshot, b: Snapshot): Snapshot {
  return {
    trips: [...a.trips, ...b.trips],
    items: [...a.items, ...b.items],
    activities: [...a.activities, ...b.activities],
    expenses: [...a.expenses, ...b.expenses],
  };
}

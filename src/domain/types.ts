export const TRIP_TYPES = ['mountains', 'sea', 'city', 'business'] as const;
export type TripType = (typeof TRIP_TYPES)[number];

export const CURRENCIES = ['PLN', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const PACK_CATEGORIES = [
  'documents',
  'clothes',
  'toiletries',
  'health',
  'electronics',
  'gear',
  'other',
] as const;
export type PackCategory = (typeof PACK_CATEGORIES)[number];

export const EXPENSE_CATEGORIES = [
  'transport',
  'lodging',
  'food',
  'activities',
  'shopping',
  'other',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

/** ISO calendar date, `YYYY-MM-DD`. Never a timestamp, so no timezone drift. */
export type ISODate = string;

export interface Traveller {
  id: string;
  name: string;
}

export interface Trip {
  id: string;
  name: string;
  destination: string;
  startDate: ISODate;
  endDate: ISODate;
  type: TripType;
  travellers: Traveller[];
  /** Optional budget limit in PLN minor units (grosze). */
  budgetMinor?: number;
  createdAt: number;
}

export interface PackingItem {
  id: string;
  tripId: string;
  name: string;
  category: PackCategory;
  qty: number;
  packed: boolean;
  /** Position in the trip's list; only the relative order inside a category matters. */
  order: number;
  /** Set when the item came from a template; lets us rescale it when the trip changes. */
  templateKey?: string;
  /** The user changed the quantity by hand, so automatic rescaling leaves it alone. */
  qtyManual?: boolean;
}

export interface Activity {
  id: string;
  tripId: string;
  day: ISODate;
  /** Optional `HH:MM`. */
  time?: string;
  title: string;
  note?: string;
  order: number;
}

export interface Expense {
  id: string;
  tripId: string;
  title: string;
  category: ExpenseCategory;
  /** Amount in minor units (grosze / euro cents). Integers only. */
  amountMinor: number;
  currency: Currency;
  paidBy: string;
  /** Traveller ids the cost is split equally between. */
  splitAmong: string[];
  createdAt: number;
}

export interface Snapshot {
  trips: Trip[];
  items: PackingItem[];
  activities: Activity[];
  expenses: Expense[];
}

export type Lang = 'pl' | 'en';

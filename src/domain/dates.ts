import type { ISODate } from './types';

const DAY_MS = 86_400_000;

/** Parse `YYYY-MM-DD` as UTC midnight so arithmetic ignores DST and local timezone. */
export function parseISO(d: ISODate): number {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, day);
}

export function toISO(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isValidISO(d: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  return toISO(parseISO(d)) === d;
}

export function todayISO(now: Date = new Date()): ISODate {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(d: ISODate, n: number): ISODate {
  return toISO(parseISO(d) + n * DAY_MS);
}

/** Inclusive length of a trip in days (same start and end = 1 day). */
export function tripDays(start: ISODate, end: ISODate): number {
  return Math.max(1, Math.round((parseISO(end) - parseISO(start)) / DAY_MS) + 1);
}

export function eachDay(start: ISODate, end: ISODate): ISODate[] {
  const n = tripDays(start, end);
  return Array.from({ length: n }, (_, i) => addDays(start, i));
}

export type TripPhase = 'upcoming' | 'ongoing' | 'past';

export interface Countdown {
  phase: TripPhase;
  /** upcoming: days to start; ongoing: current day number (1-based); past: days since the end. */
  days: number;
}

export function countdown(start: ISODate, end: ISODate, today: ISODate): Countdown {
  if (today < start) return { phase: 'upcoming', days: Math.round((parseISO(start) - parseISO(today)) / DAY_MS) };
  if (today > end) return { phase: 'past', days: Math.round((parseISO(today) - parseISO(end)) / DAY_MS) };
  return { phase: 'ongoing', days: Math.round((parseISO(today) - parseISO(start)) / DAY_MS) + 1 };
}

export function formatDate(d: ISODate, locale: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(parseISO(d));
}

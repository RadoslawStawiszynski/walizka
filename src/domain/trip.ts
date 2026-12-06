import type { ISODate } from './types';

/** Keep a day inside [start, end]. ISO dates compare correctly as strings. */
export function clampDay(day: ISODate, start: ISODate, end: ISODate): ISODate {
  if (day < start) return start;
  if (day > end) return end;
  return day;
}

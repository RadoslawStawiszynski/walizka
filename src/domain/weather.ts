import type { ISODate, TripType } from './types';
import { eachDay, parseISO } from './dates';

export type Condition = 'sunny' | 'partly' | 'cloudy' | 'rain' | 'storm' | 'snow';

export interface DayForecast {
  date: ISODate;
  tempMinC: number;
  tempMaxC: number;
  condition: Condition;
  /** 0-100 */
  precipChance: number;
  windKmh: number;
}

export interface ForecastQuery {
  destination: string;
  startDate: ISODate;
  endDate: ISODate;
  type: TripType;
}

/**
 * The seam for a real weather API. Implement this interface, return one `DayForecast`
 * per day of the trip, and register it in `src/domain/weather-provider.ts`.
 * See "Pogoda" in README for an Open-Meteo sketch (no key required).
 */
export interface WeatherProvider {
  readonly id: string;
  /** True when the numbers are invented. The UI shows a visible banner for mock providers. */
  readonly isMock: boolean;
  getForecast(q: ForecastQuery): Promise<DayForecast[]>;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // murmur3 finalizer: neighbouring inputs (consecutive dates) must not give correlated seeds.
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Small deterministic PRNG so the same trip always shows the same "forecast". */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rough northern-hemisphere seasonal curve: mean daily max in Celsius by month (0-11). */
const BASE_MAX = [2, 4, 9, 14, 19, 23, 25, 25, 20, 14, 8, 3];
const TYPE_OFFSET: Record<TripType, number> = { mountains: -8, sea: 7, city: 1, business: 1 };

export class MockWeatherProvider implements WeatherProvider {
  readonly id = 'mock';
  readonly isMock = true;

  async getForecast(q: ForecastQuery): Promise<DayForecast[]> {
    return eachDay(q.startDate, q.endDate).map((date) => forecastFor(q, date));
  }
}

export function forecastFor(q: ForecastQuery, date: ISODate): DayForecast {
  const rnd = mulberry32(hash(`${q.destination.toLowerCase()}|${date}`));
  const month = new Date(parseISO(date)).getUTCMonth();
  const max = Math.round(BASE_MAX[month] + TYPE_OFFSET[q.type] + (rnd() - 0.5) * 8);
  const min = Math.round(max - 5 - rnd() * 5);
  const roll = rnd();
  const cold = max <= 1;
  let condition: Condition;
  if (roll < 0.3) condition = 'sunny';
  else if (roll < 0.55) condition = 'partly';
  else if (roll < 0.75) condition = 'cloudy';
  else if (roll < 0.95) condition = cold ? 'snow' : 'rain';
  else condition = cold ? 'snow' : 'storm';
  const wet = condition === 'rain' || condition === 'storm' || condition === 'snow';
  const precipChance = wet ? 55 + Math.round(rnd() * 40) : condition === 'cloudy' ? 15 + Math.round(rnd() * 25) : Math.round(rnd() * 12);
  const windKmh = Math.round(6 + rnd() * (q.type === 'mountains' ? 35 : 22) + (condition === 'storm' ? 15 : 0));
  return { date, tempMinC: min, tempMaxC: max, condition, precipChance, windKmh };
}

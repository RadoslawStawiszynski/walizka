import { describe, expect, it } from 'vitest';
import { addDays, countdown, eachDay, isValidISO, tripDays } from './dates';
import { arrayMove, reorderGroup, stepGroup } from './reorder';
import { forecastFor, MockWeatherProvider } from './weather';
import { buildDemo } from './demo';
import { parseBackup, serializeBackup } from './backup';

describe('dates', () => {
  it('counts inclusive days across month and DST boundaries', () => {
    expect(tripDays('2026-03-27', '2026-03-30')).toBe(4);
    expect(tripDays('2026-05-01', '2026-05-01')).toBe(1);
    expect(eachDay('2026-02-27', '2026-03-02')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('validates ISO dates', () => {
    expect(isValidISO('2026-02-30')).toBe(false);
    expect(isValidISO('2026-02-28')).toBe(true);
    expect(isValidISO('28-02-2026')).toBe(false);
  });
  it('computes the countdown phase', () => {
    expect(countdown('2026-06-10', '2026-06-12', '2026-06-01')).toEqual({ phase: 'upcoming', days: 9 });
    expect(countdown('2026-06-10', '2026-06-12', '2026-06-10')).toEqual({ phase: 'ongoing', days: 1 });
    expect(countdown('2026-06-10', '2026-06-12', '2026-06-12')).toEqual({ phase: 'ongoing', days: 3 });
    expect(countdown('2026-06-10', '2026-06-12', '2026-06-15')).toEqual({ phase: 'past', days: 3 });
  });
});

describe('reorder', () => {
  const g = [
    { id: 'a', order: 1 },
    { id: 'b', order: 4 },
    { id: 'c', order: 7 },
  ];
  it('arrayMove is pure and bounds-safe', () => {
    const src = [1, 2, 3];
    expect(arrayMove(src, 0, 2)).toEqual([2, 3, 1]);
    expect(src).toEqual([1, 2, 3]);
    expect(arrayMove(src, 0, 9)).toEqual([1, 2, 3]);
  });
  it('reorders within a group, reusing its order slots', () => {
    const changed = reorderGroup(g, 'c', 'a');
    const result = [...g.map((x) => changed.find((c) => c.id === x.id) ?? x)].sort((x, y) => x.order - y.order).map((x) => x.id);
    expect(result).toEqual(['c', 'a', 'b']);
    expect(new Set(changed.map((c) => c.order)).size).toBe(changed.length);
  });
  it('does nothing for invalid or identical targets', () => {
    expect(reorderGroup(g, 'a', 'a')).toEqual([]);
    expect(reorderGroup(g, 'a', 'zzz')).toEqual([]);
  });
  it('steps by one and stops at the edges', () => {
    expect(stepGroup(g, 'a', -1)).toEqual([]);
    expect(stepGroup(g, 'c', 1)).toEqual([]);
    expect(stepGroup(g, 'b', -1).map((x) => x.id).sort()).toEqual(['a', 'b']);
  });
});

describe('mock weather', () => {
  const q = { destination: 'Zakopane', startDate: '2026-01-10', endDate: '2026-01-13', type: 'mountains' as const };
  it('is deterministic and covers every day', async () => {
    const p = new MockWeatherProvider();
    const a = await p.getForecast(q);
    const b = await p.getForecast(q);
    expect(a).toEqual(b);
    expect(a).toHaveLength(4);
    expect(p.isMock).toBe(true);
  });
  it('is colder in the mountains in winter than at the sea in summer', () => {
    const cold = forecastFor(q, '2026-01-10');
    const hot = forecastFor({ ...q, type: 'sea', destination: 'Split' }, '2026-07-10');
    expect(hot.tempMaxC).toBeGreaterThan(cold.tempMaxC + 15);
    expect(cold.tempMinC).toBeLessThan(cold.tempMaxC);
  });
});

describe('backup', () => {
  it('round-trips a snapshot', () => {
    const demo = buildDemo('en', '2026-06-01', 1000);
    const parsed = parseBackup(serializeBackup(demo, new Date(0)));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.snapshot).toEqual(demo);
  });
  it('rejects garbage and wrong shapes', () => {
    expect(parseBackup('{nope')).toEqual({ ok: false, error: 'json' });
    expect(parseBackup('{"app":"other"}')).toEqual({ ok: false, error: 'schema' });
  });
  it('drops orphaned rows', () => {
    const demo = buildDemo('pl', '2026-06-01', 1000);
    const broken = { ...demo, items: [...demo.items, { ...demo.items[0], id: 'x', tripId: 'ghost' }] };
    const parsed = parseBackup(serializeBackup(broken));
    expect(parsed.ok && parsed.snapshot.items.some((i) => i.tripId === 'ghost')).toBe(false);
  });
});

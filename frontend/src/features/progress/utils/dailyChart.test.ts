import { describe, expect, it } from 'vitest';
import { longDay, niceTop, shortDate } from './dailyChart';

describe('niceTop', () => {
  it.each([
    [1, 2],
    [5, 6],
    [10, 10],
    [17, 20],
    [21, 30],
    [31, 40],
    [90, 100],
    [130, 200],
  ])('puts %i answers on a scale up to %i', (value, top) => {
    expect(niceTop(value)).toBe(top);
  });
});

it('names a day without moving it to another time zone', () => {
  expect(longDay('2026-12-05')).toBe('৫ ডিসেম্বর');
  expect(shortDate('2026-12-05')).toBe('৫/১২');
});

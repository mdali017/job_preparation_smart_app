import { describe, expect, it } from 'vitest';
import { formatDhakaDate } from './date';

describe('formatDhakaDate', () => {
  it('formats UTC timestamp into Asia/Dhaka YYYY-MM-DD across midnight boundary', () => {
    // 2026-12-13T18:30:00Z is 2026-12-14T00:30:00+06:00 in Dhaka
    const utcEvening = new Date('2026-12-13T18:30:00Z');
    expect(formatDhakaDate(utcEvening)).toBe('2026-12-14');

    // 2026-12-13T17:59:00Z is 2026-12-13T23:59:00+06:00 in Dhaka
    const beforeDhakaMidnight = new Date('2026-12-13T17:59:00Z');
    expect(formatDhakaDate(beforeDhakaMidnight)).toBe('2026-12-13');
  });
});

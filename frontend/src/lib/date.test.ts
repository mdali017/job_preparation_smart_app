import { describe, expect, it } from 'vitest';
import { formatBanglaTime, formatDhakaDate } from './date';

describe('formatBanglaTime', () => {
  it.each([
    ['2026-12-26T09:35:00Z', '২৬ ডিসেম্বর, বিকাল ৩:৩৫'],
    ['2026-12-26T06:00:00Z', '২৬ ডিসেম্বর, দুপুর ১২:০০'],
    ['2026-12-26T18:05:00Z', '২৭ ডিসেম্বর, রাত ১২:০৫'],
    ['2026-12-26T03:07:00Z', '২৬ ডিসেম্বর, সকাল ৯:০৭'],
    ['2026-12-26T12:30:00Z', '২৬ ডিসেম্বর, সন্ধ্যা ৬:৩০'],
    ['2026-12-25T22:15:00Z', '২৬ ডিসেম্বর, ভোর ৪:১৫'],
  ])('writes %s as %s', (value, text) => {
    expect(formatBanglaTime(value)).toBe(text);
  });
});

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

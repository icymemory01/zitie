import { describe, expect, it } from 'vitest';
import { currentStreak, formatDateTimeShort, localDayKey } from './format';

function noonDaysAgo(days: number): number {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return date.getTime();
}

describe('format helpers', () => {
  it('formats timestamps in a stable zero-padded short form', () => {
    const timestamp = new Date(2026, 11, 23, 9, 5).getTime();
    expect(formatDateTimeShort(timestamp)).toBe('12.23 09:05');
    expect(localDayKey(timestamp)).toBe('2026-12-23');
  });

  it('counts a streak ending today or yesterday', () => {
    expect(currentStreak([noonDaysAgo(0), noonDaysAgo(1), noonDaysAgo(2)])).toBe(3);
    expect(currentStreak([noonDaysAgo(1), noonDaysAgo(2)])).toBe(2);
    expect(currentStreak([noonDaysAgo(2), noonDaysAgo(3)])).toBe(0);
    expect(currentStreak([])).toBe(0);
  });

  it('breaks the streak when a day is skipped', () => {
    expect(currentStreak([noonDaysAgo(0), noonDaysAgo(1), noonDaysAgo(3)])).toBe(2);
  });
});

import { expect, test } from 'vitest';
import { addDays, dayKey, dayOfYear, keyFromDayOfYear, localHour } from '../../src/shared/day.js';

test('dayKey uses the given time zone', () => {
  expect(dayKey(new Date('2026-03-01T23:30:00Z'), 'Asia/Ulaanbaatar')).toBe('2026-03-02');
  expect(dayKey(new Date('2027-01-01T03:00:00Z'), 'America/New_York')).toBe('2026-12-31');
  expect(localHour(new Date('2026-03-01T20:10:00Z'), 'Asia/Ulaanbaatar')).toBe(4);
});

test('day-of-year round trip', () => {
  expect(dayOfYear('2026-01-01')).toBe(0);
  expect(dayOfYear('2026-12-31')).toBe(364);
  expect(keyFromDayOfYear(2024, 365)).toBe('2024-12-31');
  expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
});

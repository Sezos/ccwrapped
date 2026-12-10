import { expect, test } from 'vitest';
import type { WrappedStats } from '../src/shared/types.js';
import { summaryLines } from '../src/summary.js';
import { typical } from './fixtures/payload-stats.js';

function stats(): WrappedStats {
  const hours = new Array(24).fill(0);
  hours[4] = 9;
  return {
    ...typical(),
    year: 2026,
    since: '2026-02-13',
    messages: 186336,
    sessions: 235,
    longestStreak: 24,
    hours,
    models: [{ name: 'Opus 5.5', share: 70 }],
    tools: [{ name: 'Bash', count: 20660 }],
  };
}

test('three exact lines', () => {
  expect(summaryLines(stats())).toEqual([
    'ccwrapped · 2026 (since Feb 13)',
    '186,336 messages · 235 sessions · 24-day streak',
    'Peak hour 4 am · Opus 5.5 · Bash ×20,660',
  ]);
});

test('noon and midnight, empty lists omit their pieces', () => {
  const s = stats();
  s.hours = new Array(24).fill(0);
  s.hours[12] = 5;
  s.models = [];
  s.tools = [];
  expect(summaryLines(s)[2]).toBe('Peak hour 12 pm');
  s.hours = new Array(24).fill(0);
  s.hours[0] = 5;
  expect(summaryLines(s)[2]).toBe('Peak hour 12 am');
});

test('no model, tool kept', () => {
  const s = stats();
  s.models = [];
  expect(summaryLines(s)[2]).toBe('Peak hour 4 am · Bash ×20,660');
});

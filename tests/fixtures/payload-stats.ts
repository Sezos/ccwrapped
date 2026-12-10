import type { WrappedStats } from '../../src/shared/types.js';

export function typical(): WrappedStats {
  return {
    year: 2026,
    since: '2026-01-03',
    detailFrom: '2026-02-10',
    tokensFrom: '2026-02-01',
    messages: 12345,
    sessions: 321,
    prompts: 4567,
    activeDays: 142,
    longestStreak: 21,
    busiestDay: { date: '2026-06-18', messages: 480 },
    weeks: Array.from({ length: 53 }, (_, i) => i % 4),
    weeksTracked: 39, // i % 4 is 0 for 14 of the 53 weeks
    hours: Array.from({ length: 24 }, (_, i) => i * 3),
    models: [
      { name: 'opus', share: 62 },
      { name: 'sonnet', share: 38 },
    ],
    tools: [
      { name: 'Bash', count: 900 },
      { name: 'Edit', count: 700 },
      { name: 'Read', count: 650 },
    ],
    projects: [
      { name: 'Хөтөлбөр', prompts: 400 },
      { name: 'rocket🚀app', prompts: 300 },
      { name: 'site', prompts: 100 },
    ],
    tokens: 98_000_000,
  };
}

export function heavy(): WrappedStats {
  return {
    ...typical(),
    messages: 987_654_321,
    sessions: 987_654_321,
    prompts: 987_654_321,
    tokens: 987_654_321,
    models: [
      { name: 'claude-opus-4-5-long-name', share: 33 },
      { name: 'claude-sonnet-4-5-long-name', share: 33 },
      { name: 'claude-haiku-4-5-long-name', share: 22 },
      { name: 'another-model-with-name', share: 11 },
    ],
    tools: ['Bash', 'Edit', 'Read', 'Grep', 'WebFetch'].map((n, i) => ({
      name: `${n}${'x'.repeat(20)}`,
      count: 987_654_321 - i,
    })),
    projects: [0, 1, 2, 3, 4].map((i) => ({
      name: `${'проект'.repeat(7)}`.slice(0, 40) + i,
      prompts: 987_654_321 - i,
    })),
    weeks: Array.from({ length: 53 }, (_, i) => (i * 7 + 1) % 4),
    weeksTracked: 40, // (i * 7 + 1) % 4 is 0 for 13 of the 53 weeks
    hours: Array.from({ length: 24 }, (_, i) => 987_654_321 - i * 1000),
  };
}

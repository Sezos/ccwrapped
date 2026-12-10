import { describe, expect, it } from 'vitest';
import { personality } from '../../src/shared/personality.js';
import type { WrappedStats } from '../../src/shared/types.js';

function stats(over: Partial<WrappedStats> = {}): WrappedStats {
  return {
    year: 2026,
    since: '2026-01-02',
    detailFrom: '2026-01-02',
    tokensFrom: '2026-01-02',
    messages: 100,
    sessions: 10,
    prompts: 50,
    activeDays: 20,
    longestStreak: 4,
    busiestDay: { date: '2026-03-03', messages: 30 },
    weeks: [],
    weeksTracked: 20,
    hours: new Array(24).fill(0),
    models: [{ name: 'Opus', share: 1 }],
    tools: [{ name: 'Bash', count: 10 }],
    projects: [
      { name: 'alpha', prompts: 20 },
      { name: 'beta', prompts: 10 },
    ],
    tokens: 1000,
    ...over,
  };
}

function hoursAt(peak: number): number[] {
  // A full 3-hour block starting at `peak`, so that window is the unique maximum.
  const h = new Array(24).fill(0);
  for (let i = 0; i < 3; i++) h[(peak + i) % 24] = 40;
  return h;
}

describe('personality adjective', () => {
  it.each([
    [2, 'Night-Shift'],
    [6, 'Early-Bird'],
    [13, 'Nine-to-Five'],
    [21, 'After-Hours'],
  ])('busiest block starting at hour %i gives %s', (hour, adjective) => {
    expect(personality(stats({ hours: hoursAt(hour) })).adjective).toBe(adjective);
  });

  it('wraps around midnight', () => {
    const h = new Array(24).fill(0);
    h[22] = 10;
    h[23] = 10;
    h[0] = 10;
    // window starting at 22 holds 30; its middle hour 23 is After-Hours
    expect(personality(stats({ hours: h })).adjective).toBe('After-Hours');
  });

  it('breaks ties toward the earliest start', () => {
    const h = new Array(24).fill(0);
    h[3] = 5;
    h[15] = 5;
    expect(personality(stats({ hours: h })).adjective).toBe('Night-Shift');
  });

  it.each([
    [6, 'Early-Bird'],
    [2, 'Night-Shift'],
    [20, 'After-Hours'],
  ])('a single-hour peak at %i gives %s', (hour, adjective) => {
    const h = new Array(24).fill(0);
    h[hour] = 40;
    expect(personality(stats({ hours: h })).adjective).toBe(adjective);
  });

  it('defaults to Nine-to-Five with no prompts', () => {
    expect(personality(stats()).adjective).toBe('Nine-to-Five');
  });
});

describe('personality noun', () => {
  const noun = (tools: { name: string; count: number }[]) => personality(stats({ tools })).noun;

  it('maps each group', () => {
    expect(noun([{ name: 'Bash', count: 5 }])).toBe('Operator');
    expect(noun([{ name: 'Edit', count: 5 }])).toBe('Architect');
    expect(noun([{ name: 'Write', count: 5 }])).toBe('Architect');
    expect(noun([{ name: 'Agent', count: 5 }])).toBe('Conductor');
    expect(noun([{ name: 'Task', count: 5 }])).toBe('Conductor');
    expect(noun([{ name: 'Grep', count: 5 }])).toBe('Detective');
    expect(noun([{ name: 'Claude in Chrome', count: 5 }])).toBe('Tester');
    expect(noun([{ name: 'Claude Browser', count: 5 }])).toBe('Tester');
    expect(noun([{ name: 'playwright', count: 5 }])).toBe('Tester');
  });

  it('sums within a group', () => {
    expect(
      noun([
        { name: 'Bash', count: 10 },
        { name: 'Edit', count: 6 },
        { name: 'Write', count: 6 },
      ]),
    ).toBe('Architect');
  });

  it('ignores ungrouped tools and falls back to Explorer', () => {
    expect(noun([])).toBe('Explorer');
    expect(noun([{ name: 'Shopify', count: 99 }])).toBe('Explorer');
    expect(
      noun([
        { name: 'Shopify', count: 99 },
        { name: 'Read', count: 1 },
      ]),
    ).toBe('Detective');
  });

  it('breaks ties by listing order', () => {
    expect(
      noun([
        { name: 'Read', count: 5 },
        { name: 'Edit', count: 5 },
      ]),
    ).toBe('Architect');
  });

  it('is deterministic', () => {
    const s = stats({ hours: hoursAt(7) });
    expect(personality(s)).toEqual(personality(s));
  });
});

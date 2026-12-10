import { describe, expect, it } from 'vitest';
import type { TranscriptDay, TranscriptStats } from '../../src/scan/accumulate.js';
import type { CacheDay } from '../../src/scan/cache.js';
import { addDays } from '../../src/shared/day.js';
import { buildStats } from '../../src/stats/build.js';

const tday = (messages: number, tokens = 0, sessions: string[] = ['s'], prompts = 0): TranscriptDay => ({
  messages,
  prompts,
  tokens,
  sessions: new Set(sessions),
});

const transcript = (over: Partial<TranscriptStats> = {}): TranscriptStats => ({
  days: new Map(),
  sessions: 0,
  hours: new Array(24).fill(0),
  models: new Map(),
  tools: new Map(),
  projects: new Map(),
  usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  ...over,
});

const opts = { year: 2026, hideProjects: false };

describe('buildStats', () => {
  it('returns null when no day has messages', () => {
    expect(buildStats(transcript(), new Map(), opts)).toBeNull();
    const zero = transcript({ days: new Map([['2026-03-01', tday(0)]]) });
    expect(buildStats(zero, new Map([['2026-03-02', { messages: 0, sessions: 0, tokens: 5 }]]), opts)).toBeNull();
  });

  it('merges transcript over cache without double counting', () => {
    const cache = new Map<string, CacheDay>();
    // cache: Feb 13 .. Aug 31 (tokens null until Mar 1), plus Oct 15 which the transcript overrides
    for (let d = '2026-02-13'; d <= '2026-08-31'; d = addDays(d, 1)) {
      cache.set(d, { messages: 10, sessions: 1, tokens: d < '2026-03-01' ? null : 100 });
    }
    cache.set('2026-10-15', { messages: 999, sessions: 9, tokens: 999 });
    cache.set('2025-12-31', { messages: 50, sessions: 5, tokens: 50 });
    const days = new Map<string, TranscriptDay>();
    days.set('2026-10-15', tday(7, 70, ['a', 'b'], 3));
    days.set('2026-10-16', tday(0, 5, ['a'])); // sidechain-only
    days.set('2026-10-20', tday(3, 30, ['c'], 2));
    const s = buildStats(transcript({ days, sessions: 3 }), cache, opts);
    expect(s).not.toBeNull();
    if (!s) return;
    const n = Math.round((Date.UTC(2026, 7, 31) - Date.UTC(2026, 1, 13)) / 86_400_000) + 1;
    expect(n).toBe(200); // Feb 13..Aug 31 inclusive
    expect(s.messages).toBe(n * 10 + 7 + 3);
    expect(s.sessions).toBe(3 + n);
    expect(s.since).toBe('2026-02-13');
    expect(s.detailFrom).toBe('2026-10-15');
    expect(s.tokensFrom).toBe('2026-03-01');
    expect(s.tokens).toBe((n - 16) * 100 + 70 + 30); // the 0-message day contributes nothing
    expect(s.activeDays).toBe(n + 2);
    expect(s.busiestDay).toEqual({ date: '2026-02-13', messages: 10 });
  });

  it('counts a session spanning several days once', () => {
    const days = new Map<string, TranscriptDay>([
      ['2026-04-01', tday(2, 0, ['a'])],
      ['2026-04-02', tday(2, 0, ['a'])],
    ]);
    const cache = new Map<string, CacheDay>([['2026-03-01', { messages: 5, sessions: 2, tokens: null }]]);
    expect(buildStats(transcript({ days, sessions: 1 }), cache, opts)?.sessions).toBe(3);
  });

  it('does not bridge streaks across gaps and fills weeks', () => {
    const days = new Map<string, TranscriptDay>([
      ['2026-01-01', tday(1)],
      ['2026-01-02', tday(1)],
      ['2026-01-03', tday(1)],
      ['2026-01-20', tday(1)],
      ['2026-01-21', tday(1)],
    ]);
    const s = buildStats(transcript({ days, sessions: 1 }), new Map(), opts);
    expect(s?.longestStreak).toBe(3);
    expect(s?.weeks).toHaveLength(53);
    expect(s?.weeks[0]).not.toBe(0);
    expect(s?.weeks[1]).toBe(0);
    expect(s?.weeks[2]).not.toBe(0);
    expect(s?.weeksTracked).toBe(2);
  });

  it('counts weeks tracked as the weeks with any messages', () => {
    const days = new Map<string, TranscriptDay>();
    for (let w = 0; w < 53; w += 2) days.set(addDays('2026-01-01', w * 7), tday(1));
    const s = buildStats(transcript({ days }), new Map(), opts);
    expect(s?.weeksTracked).toBe(27);
    expect(s?.weeksTracked).toBe(s?.weeks.filter((w) => w > 0).length);
  });

  it('assigns tertiles, with a single active week = 3', () => {
    const one = buildStats(transcript({ days: new Map([['2026-01-01', tday(4)]]) }), new Map(), opts);
    expect(one?.weeks[0]).toBe(3);
    // weeks 0..5 with 1..6 messages
    const days = new Map<string, TranscriptDay>();
    for (let w = 0; w < 6; w++) days.set(addDays('2026-01-01', w * 7), tday(w + 1));
    const s = buildStats(transcript({ days }), new Map(), opts);
    expect(s?.weeks.slice(0, 6)).toEqual([1, 1, 2, 2, 3, 3]);
  });

  it('leaves out blank tool names and merges provider model ids', () => {
    const t = transcript({
      days: new Map([['2026-05-05', tday(1)]]),
      models: new Map([
        ['claude-opus-5-5', 3],
        ['us.anthropic.claude-opus-5-5-v1:0', 1],
      ]),
      tools: new Map([
        ['', 50],
        ['  ', 40],
        ['Bash', 1],
      ]),
    });
    const s = buildStats(t, new Map(), opts);
    expect(s?.tools).toEqual([{ name: 'Bash', count: 1 }]);
    expect(s?.models).toEqual([{ name: 'Opus 5.5', share: 100 }]);
  });

  it('shares models, merges tools, caps projects', () => {
    const t = transcript({
      days: new Map([['2026-05-05', tday(1)]]),
      models: new Map([
        ['claude-opus-5-5', 5],
        ['claude-haiku-4-5-20251001', 2],
        ['claude-haiku-4-5', 1],
        ['<synthetic>', 40],
      ]),
      tools: new Map([
        ['Bash', 3],
        ['mcp__claude-in-chrome__computer', 2],
        ['mcp__claude-in-chrome__find', 2],
        ['SubagentHandback', 99],
        ['mcp__ccd_turn__x', 99],
        ['Read', 1],
        ['Edit', 1],
        ['Grep', 1],
        ['Glob', 1],
      ]),
      projects: new Map([
        ['b', 2],
        ['a', 2],
        ['c', 9],
        ['d', 1],
        ['e', 1],
        ['f', 1],
      ]),
    });
    const s = buildStats(t, new Map(), opts);
    expect(s?.models).toEqual([
      { name: 'Opus 5.5', share: 62 },
      { name: 'Haiku 4.5', share: 37 },
    ]);
    expect(s?.tools).toEqual(
      [
        { name: 'Bash', count: 3 },
        { name: 'Claude in Chrome', count: 4 },
        { name: 'Edit', count: 1 },
        { name: 'Glob', count: 1 },
        { name: 'Grep', count: 1 },
      ].sort((x, y) => y.count - x.count || x.name.localeCompare(y.name)),
    );
    expect(s?.projects).toEqual([
      { name: 'c', prompts: 9 },
      { name: 'a', prompts: 2 },
      { name: 'b', prompts: 2 },
      { name: 'd', prompts: 1 },
      { name: 'e', prompts: 1 },
    ]);
    expect(buildStats(t, new Map(), { year: 2026, hideProjects: true })?.projects).toEqual([]);
  });
});

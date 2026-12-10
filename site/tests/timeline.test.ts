import { planSlides, type SlideId } from '@shared/slides.js';
import type { WrappedStats } from '@shared/types.js';
import { describe, expect, it } from 'vitest';
import { SLIDE_SECONDS, timeline } from '../src/render/timeline.js';

const fullStats: WrappedStats = {
  year: 2026,
  since: '2026-02-13',
  detailFrom: '2026-10-15',
  tokensFrom: '2026-09-01',
  messages: 186_336,
  sessions: 303,
  prompts: 2_727,
  activeDays: 142,
  longestStreak: 24,
  busiestDay: { date: '2026-10-28', messages: 1_202 },
  weeks: new Array(53).fill(1),
  weeksTracked: 53,
  hours: new Array(24).fill(1),
  models: [{ name: 'Opus 4.5', share: 100 }],
  tools: [{ name: 'Bash', count: 100 }],
  projects: [
    { name: 'a', prompts: 2 },
    { name: 'b', prompts: 1 },
  ],
  tokens: 1_000_000,
};

describe('SLIDE_SECONDS', () => {
  it('gives the intro 2.5 s, the outro 4 s and the rest 3 s', () => {
    expect(SLIDE_SECONDS.intro).toBe(2.5);
    expect(SLIDE_SECONDS.outro).toBe(4);
    for (const id of ['messages', 'streak', 'hours', 'models', 'tools', 'projects', 'tokens', 'personality'] as const) {
      expect(SLIDE_SECONDS[id]).toBe(3);
    }
  });
});

describe('timeline', () => {
  const ids = planSlides(fullStats, { hideProjects: false });
  const tl = timeline(ids);

  it('lasts 20–32 s for full stats', () => {
    expect(ids).toHaveLength(10);
    expect(tl.total).toBeGreaterThanOrEqual(20);
    expect(tl.total).toBeLessThanOrEqual(32);
    expect(tl.total).toBeCloseTo(ids.reduce((s, id) => s + SLIDE_SECONDS[id], 0));
  });

  it('starts on the intro at t = 0', () => {
    expect(tl.at(0)).toEqual({ id: 'intro', index: 0, t: 0 });
  });

  it('ends on the outro', () => {
    const end = tl.at(tl.total - 0.001);
    expect(end.id).toBe('outro');
    expect(end.index).toBe(ids.length - 1);
    expect(end.t).toBeGreaterThan(0.99);
    expect(end.t).toBeLessThanOrEqual(1);
  });

  it('maps a time inside a slide to its index and progress', () => {
    // intro 2.5 s, then messages 3 s: 4 s is half-way through messages.
    expect(tl.at(4)).toEqual({ id: 'messages', index: 1, t: 0.5 });
    expect(tl.at(2.5)).toEqual({ id: 'messages', index: 1, t: 0 });
  });

  it('clamps outside the range', () => {
    expect(tl.at(-5)).toEqual({ id: 'intro', index: 0, t: 0 });
    expect(tl.at(tl.total + 10)).toEqual({ id: 'outro', index: ids.length - 1, t: 1 });
  });

  it('handles a short plan', () => {
    const short: SlideId[] = ['intro', 'messages', 'hours', 'tokens', 'personality', 'outro'];
    expect(timeline(short).total).toBe(2.5 + 3 * 4 + 4);
  });
});

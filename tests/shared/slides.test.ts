import { describe, expect, it } from 'vitest';
import { planSlides } from '../../src/shared/slides.js';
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
    hours: new Array(24).fill(1),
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

const opts = { hideProjects: false };

describe('planSlides', () => {
  it('returns all ten in order for full stats', () => {
    expect(planSlides(stats(), opts)).toEqual([
      'intro',
      'messages',
      'streak',
      'hours',
      'models',
      'tools',
      'projects',
      'tokens',
      'personality',
      'outro',
    ]);
  });

  it('drops streak under 3 active days', () => {
    expect(planSlides(stats({ activeDays: 2 }), opts)).not.toContain('streak');
    expect(planSlides(stats({ activeDays: 3 }), opts)).toContain('streak');
  });

  it('drops models when empty', () => {
    expect(planSlides(stats({ models: [] }), opts)).not.toContain('models');
  });

  it('drops tools when the total is under 5', () => {
    const few = [
      { name: 'Bash', count: 2 },
      { name: 'Read', count: 2 },
    ];
    expect(planSlides(stats({ tools: few }), opts)).not.toContain('tools');
    expect(planSlides(stats({ tools: [{ name: 'Bash', count: 5 }] }), opts)).toContain('tools');
  });

  it('drops projects when hidden or fewer than 2', () => {
    expect(planSlides(stats(), { hideProjects: true })).not.toContain('projects');
    expect(planSlides(stats({ projects: [{ name: 'a', prompts: 1 }] }), opts)).not.toContain('projects');
  });

  it('always keeps the core slides', () => {
    const bare = planSlides(stats({ activeDays: 0, models: [], tools: [], projects: [] }), { hideProjects: true });
    expect(bare).toEqual(['intro', 'messages', 'hours', 'tokens', 'personality', 'outro']);
  });
});

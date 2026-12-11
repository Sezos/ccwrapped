import type { SlideId } from '@shared/slides.js';
import type { WrappedStats } from '@shared/types.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type DrawOp, type Measure, paint, type SlideCtx } from '../src/render/ops.js';
import { LAYOUTS } from '../src/render/slides/index.js';
import { commas, compact, fromLabel, monthDay } from '../src/render/slides/kit.js';
import { comparison } from '../src/render/slides/tokens.js';

type TextOp = Extract<DrawOp, { op: 'text' }>;

const fake: Measure = (text, size) => text.length * size * 0.6;

const PROJECTS = ['zephyr-ledger', 'Хөтөлбөр-апп', 'night-market-api', 'dotfiles-v9', 'quill-notes'];

function full(over: Partial<WrappedStats> = {}): WrappedStats {
  const weeks = over.weeks ?? Array.from({ length: 53 }, (_, i) => (i < 6 || i === 30 ? 0 : (i % 3) + 1));
  return {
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
    weeks,
    weeksTracked: weeks.filter((w) => w > 0).length,
    hours: [2, 1, 1, 3, 3, 2, 1, 0, 1, 2, 4, 5, 5, 6, 9, 12, 11, 8, 6, 4, 5, 5, 4, 3],
    models: [
      { name: 'Opus 4.5', share: 75 },
      { name: 'Sonnet 4.5', share: 20 },
      { name: 'Haiku 4.5', share: 4 },
    ],
    tools: [
      { name: 'Bash', count: 20_660 },
      { name: 'Edit', count: 9_120 },
      { name: 'Read', count: 8_044 },
      { name: 'Grep', count: 3_100 },
      { name: 'Chrome Browser', count: 811 },
    ],
    projects: PROJECTS.map((name, i) => ({ name, prompts: 1_200 - i * 200 })),
    tokens: 25_700_000_000,
    ...over,
  };
}

/** One session on one day. */
function minimal(): WrappedStats {
  const hours = new Array(24).fill(0);
  hours[21] = 2;
  return {
    year: 2026,
    since: '2026-12-01',
    detailFrom: '2026-12-01',
    tokensFrom: '2026-12-01',
    messages: 4,
    sessions: 1,
    prompts: 2,
    activeDays: 1,
    longestStreak: 1,
    busiestDay: { date: '2026-12-01', messages: 4 },
    weeks: Array.from({ length: 53 }, (_, i) => (i === 47 ? 1 : 0)),
    weeksTracked: 1,
    hours,
    models: [{ name: 'Opus 4.5', share: 100 }],
    tools: [{ name: 'Bash', count: 3 }],
    projects: [{ name: 'scratch-pad-x', prompts: 2 }],
    tokens: 5_000,
  };
}

/** Cache-only data: no transcripts, no tokens, weeks dropped from the link. */
function bare(): WrappedStats {
  return {
    ...minimal(),
    detailFrom: null,
    tokensFrom: null,
    prompts: 0,
    weeks: [],
    hours: new Array(24).fill(0),
    models: [],
    tools: [],
    projects: [],
    tokens: 0,
  };
}

/** Everything as long and as large as the payload allows. */
function heavy(): WrappedStats {
  return full({
    messages: 987_654_321,
    sessions: 987_654_321,
    prompts: 987_654_321,
    activeDays: 365,
    longestStreak: 365,
    busiestDay: { date: '2026-12-31', messages: 987_654_321 },
    tokens: 987_654_321_000_000,
    models: [
      { name: 'claude-opus-4-5-long-name-with-extra', share: 33 },
      { name: 'claude-sonnet-4-5-long-name', share: 33 },
      { name: 'claude-haiku-4-5-long-name', share: 22 },
      { name: 'another-model-with-name', share: 11 },
    ],
    tools: ['Bash', 'Edit', 'Read', 'Grep', 'WebFetch'].map((n, i) => ({
      name: `${n}${'x'.repeat(40)}`,
      count: 987_654_321 - i,
    })),
    projects: [0, 1, 2, 3, 4].map((i) => ({
      name: `${'Өгөгдлийн'.repeat(7).slice(0, 59)}${i}`,
      prompts: 987_654_321 - i,
    })),
  });
}

const IDS = Object.keys(LAYOUTS) as SlideId[];

function ctx(stats: WrappedStats, over: Partial<SlideCtx> = {}): SlideCtx {
  return { stats, theme: 'highlighter', index: 1, hideProjects: false, measure: fake, ...over };
}

function texts(ops: DrawOp[]): TextOp[] {
  return ops.filter((o): o is TextOp => o.op === 'text');
}

function strings(ops: DrawOp[]): string[] {
  return texts(ops).map((o) => o.text);
}

function joined(ops: DrawOp[]): string {
  return strings(ops).join(' ');
}

function box(o: TextOp, measure: Measure): { x0: number; x1: number; y0: number; y1: number } {
  const w = measure(o.text, o.size, o.weight);
  const x0 = o.align === 'left' ? o.x : o.align === 'center' ? o.x - w / 2 : o.x - w;
  return { x0, x1: x0 + w, y0: o.y - o.size, y1: o.y };
}

describe('LAYOUTS', () => {
  it('has a layout for all ten slides', () => {
    expect(IDS.sort()).toEqual(
      ['hours', 'intro', 'messages', 'models', 'outro', 'personality', 'projects', 'streak', 'tokens', 'tools'].sort(),
    );
  });

  const cases: [string, () => WrappedStats][] = [
    ['full', full],
    ['minimal', minimal],
    ['bare', bare],
    ['heavy', heavy],
  ];
  for (const [name, make] of cases) {
    for (const hideProjects of [false, true]) {
      it(`keeps every text op in the safe zone (${name}${hideProjects ? ', hidden projects' : ''})`, () => {
        for (const id of IDS) {
          for (const t of [0, 0.25, 0.5, 0.75, 1]) {
            for (const o of texts(LAYOUTS[id](ctx(make(), { hideProjects }), t))) {
              const b = box(o, fake);
              const where = `${id} t=${t} "${o.text}" size=${o.size}`;
              expect(b.x0, where).toBeGreaterThanOrEqual(60 - 1e-6);
              expect(b.x1, where).toBeLessThanOrEqual(1020 + 1e-6);
              expect(b.y0, where).toBeGreaterThanOrEqual(250 - 1e-6);
              expect(b.y1, where).toBeLessThanOrEqual(1580 + 1e-6);
              expect(o.size, where).toBeGreaterThan(0);
            }
          }
        }
      });
    }
  }

  it('starts with a full-canvas background rect in the theme colour for the slide index', () => {
    for (const id of IDS) {
      const ops = LAYOUTS[id](ctx(full(), { theme: 'signal', index: 7 }), 0.5);
      expect(ops[0]).toEqual({ op: 'rect', x: 0, y: 0, w: 1080, h: 1920, fill: '#6A2BD9' });
    }
  });

  it('is deterministic: no clock, no randomness', () => {
    const boom = () => {
      throw new Error('impure');
    };
    vi.spyOn(Math, 'random').mockImplementation(boom);
    vi.spyOn(Date, 'now').mockImplementation(boom);
    vi.spyOn(performance, 'now').mockImplementation(boom);
    for (const id of IDS) {
      for (const t of [0, 0.37, 1]) {
        expect(LAYOUTS[id](ctx(full()), t)).toEqual(LAYOUTS[id](ctx(full()), t));
      }
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });
});

describe('intro', () => {
  it('shows the year and "since Feb 13" when data starts after Jan 1', () => {
    const s = joined(LAYOUTS.intro(ctx(full()), 1));
    expect(s).toContain('2026');
    expect(s).toContain('Claude Code');
    expect(s).toContain('since Feb 13');
  });

  it('says nothing about "since" when data starts on Jan 1', () => {
    const s = joined(LAYOUTS.intro(ctx(full({ since: '2026-01-01' })), 1));
    expect(s).not.toContain('since');
  });
});

describe('messages', () => {
  it('headlines the formatted message count and the word "messages"', () => {
    const ops = LAYOUTS.messages(ctx(full()), 1);
    expect(strings(ops)).toContain('186,336');
    expect(strings(ops)).toContain('messages');
    expect(joined(ops)).toContain('303');
    expect(joined(ops)).toContain('sessions');
  });

  it('keeps "prompts" to a small secondary line with its own range', () => {
    const ops = texts(LAYOUTS.messages(ctx(full()), 1));
    const headline = Math.max(...ops.map((o) => o.size));
    const prompts = ops.filter((o) => /prompts/i.test(o.text));
    expect(prompts.length).toBeGreaterThan(0);
    for (const o of prompts) expect(o.size).toBeLessThanOrEqual(headline / 4);
    expect(prompts.map((o) => o.text).join(' ')).toContain('2,727 prompts');
    expect(prompts.map((o) => o.text).join(' ')).toContain('from Oct 15');
  });

  it('drops the range when prompts cover the whole period', () => {
    const s = joined(LAYOUTS.messages(ctx(full({ detailFrom: '2026-02-13' })), 1));
    expect(s).toContain('2,727 prompts');
    expect(s).not.toContain('from');
  });

  it('drops the prompts line when there are no transcripts', () => {
    expect(joined(LAYOUTS.messages(ctx(bare()), 1))).not.toContain('prompts');
  });

  it('counts up: fewer messages part-way through', () => {
    const at0 = strings(LAYOUTS.messages(ctx(full()), 0));
    expect(at0).not.toContain('186,336');
    expect(at0).toContain('0');
  });

  it('keeps a big number on one line, shrinking it to fit', () => {
    const ops = texts(LAYOUTS.messages(ctx(heavy()), 1));
    const whole = ops.find((o) => o.text === '987,654,321');
    expect(whole).toBeDefined();
    if (!whole) return;
    const chars = ops.filter((o) => o.size === whole.size && o.text.length === 1);
    expect(chars.map((o) => o.text).join('')).toBe('987,654,321');
    expect(new Set(chars.map((o) => o.y)).size).toBe(1);
  });

  it('draws digits in fixed-width cells, so the number does not jitter', () => {
    // A measure where "1" is half as wide as other digits.
    const narrowOne: Measure = (text, size) => [...text].reduce((w, c) => w + (c === '1' ? 0.3 : 0.6) * size, 0);
    const layoutOf = (messages: number) =>
      texts(LAYOUTS.messages(ctx(full({ messages }), { measure: narrowOne }), 1)).filter(
        (o) => o.text.length === 1 && (o.alpha ?? 1) > 0,
      );
    const ones = layoutOf(111_111);
    const eights = layoutOf(888_888);
    const pos = (ops: TextOp[]) => ops.filter((o) => /\d|,/.test(o.text)).map((o) => [o.x, o.y, o.size]);
    expect(pos(ones)).toEqual(pos(eights));
  });
});

describe('detail ranges', () => {
  for (const id of ['hours', 'models', 'tools', 'projects'] as const) {
    it(`${id} shows "from Oct 15" when transcripts start after since`, () => {
      expect(joined(LAYOUTS[id](ctx(full()), 1))).toContain('from Oct 15');
    });
    it(`${id} has no range when transcripts cover the whole period`, () => {
      expect(joined(LAYOUTS[id](ctx(full({ detailFrom: '2026-02-13' })), 1))).not.toContain('from ');
    });
  }

  it('tokens use tokensFrom', () => {
    expect(joined(LAYOUTS.tokens(ctx(full()), 1))).toContain('from Sep 1');
    expect(joined(LAYOUTS.tokens(ctx(full({ tokensFrom: '2026-02-13' })), 1))).not.toContain('from ');
  });
});

describe('streak', () => {
  it('shows the streak, active days and busiest day', () => {
    const s = joined(LAYOUTS.streak(ctx(full()), 1));
    expect(s).toContain('24');
    expect(s).toContain('142');
    expect(s).toContain('Oct 28');
    expect(s).toContain('1,202');
  });
});

describe('hours', () => {
  const spike = (h: number) => Array.from({ length: 24 }, (_, i) => (i === h ? 10 : 0));
  const cases: [number, string, string][] = [
    [2, '2', 'Night owl 🦉'],
    [6, '6', 'Early bird ☀️'],
    [12, '12', 'Office hours'],
    [20, '8', 'After hours'],
  ];
  for (const [h, shown, label] of cases) {
    it(`peak at ${h}:00 reads "${shown}" with the label "${label}"`, () => {
      const ss = strings(LAYOUTS.hours(ctx(full({ hours: spike(h) })), 1));
      expect(ss).toContain(shown);
      expect(ss).toContain(label);
    });
  }

  it('never uses the placeholder copy', () => {
    expect(joined(LAYOUTS.hours(ctx(full()), 1))).not.toContain('coffee');
  });
});

describe('models and tools', () => {
  it('models show the top model and its share', () => {
    const s = joined(LAYOUTS.models(ctx(full()), 1));
    expect(s).toContain('Opus 4.5');
    expect(s).toContain('75%');
  });

  it('model rows count up in fixed-width digit cells, right-aligned to the safe zone', () => {
    const narrowOne: Measure = (text, size) => [...text].reduce((w, c) => w + (c === '1' ? 0.3 : 0.6) * size, 0);
    const rows = (share: number, t: number) => {
      const stats = full({
        models: [
          { name: 'Opus 4.5', share: 50 },
          { name: 'Sonnet 4.5', share },
        ],
      });
      const ops = texts(LAYOUTS.models(ctx(stats, { measure: narrowOne }), t));
      // Per-model rows are drawn at 44 px; the hero share is larger.
      return ops.filter((o) => o.size === 44 && o.text.length === 1 && (o.alpha ?? 1) > 0);
    };
    const ones = rows(11, 1);
    const eights = rows(88, 1);
    expect(ones.map((o) => o.text).join('')).toContain('11%');
    expect(eights.map((o) => o.text).join('')).toContain('88%');
    const pos = (ops: TextOp[]) => ops.map((o) => [o.x, o.y, o.align]);
    expect(pos(ones)).toEqual(pos(eights));
    for (const o of ones) expect(box(o, narrowOne).x1).toBeLessThanOrEqual(1020 + 1e-6);
    // The whole value is readable from the invisible copy.
    expect(strings(LAYOUTS.models(ctx(full()), 1))).toContain('20%');
  });

  it('tools list the top tools with counts', () => {
    const s = joined(LAYOUTS.tools(ctx(full()), 1));
    for (const name of ['Bash', 'Edit', 'Read', 'Grep', 'Chrome Browser']) expect(s).toContain(name);
    expect(s).toContain('20,660');
  });
});

describe('projects', () => {
  it('lists project names when shown', () => {
    const s = joined(LAYOUTS.projects(ctx(full()), 1));
    expect(s).toContain('zephyr-ledger');
    expect(s).toContain('Хөтөлбөр-апп');
  });

  it('truncates a 60-character Cyrillic name with an ellipsis and stays in bounds', () => {
    const name = 'Өгөгдлийн-шинжилгээний-систем-хөгжүүлэлтийн-төсөл-версия-two'.slice(0, 60);
    expect([...name]).toHaveLength(60);
    const ops = texts(LAYOUTS.projects(ctx(full({ projects: [{ name, prompts: 9 }, ...full().projects] })), 1));
    const shown = ops.find((o) => o.text.startsWith('Өгөгдлийн'));
    expect(shown).toBeDefined();
    if (!shown) return;
    expect(shown.text === name || shown.text.endsWith('…')).toBe(true);
    const b = box(shown, fake);
    expect(b.x0).toBeGreaterThanOrEqual(60);
    expect(b.x1).toBeLessThanOrEqual(1020);
  });
});

describe('hideProjects', () => {
  it('no slide shows a project name', () => {
    for (const id of IDS) {
      for (const t of [0, 0.5, 1]) {
        for (const text of strings(LAYOUTS[id](ctx(full(), { hideProjects: true }), t))) {
          for (const p of PROJECTS) expect(text, `${id}: ${text}`).not.toContain(p);
        }
      }
    }
  });

  it('the outro shows no project names even when projects are visible', () => {
    for (const text of strings(LAYOUTS.outro(ctx(full()), 1))) {
      for (const p of PROJECTS) expect(text).not.toContain(p);
    }
  });
});

describe('tokens', () => {
  it('shows a compact total and a Harry Potter comparison', () => {
    const s = joined(LAYOUTS.tokens(ctx(full()), 1));
    expect(s).toContain('25.7B');
    expect(s).toContain('tokens');
    expect(s).toMatch(/≈ [\d,.]+× the whole Harry Potter series/);
  });

  it('uses a fraction of the series for small totals', () => {
    expect(joined(LAYOUTS.tokens(ctx(minimal()), 1))).toMatch(/of the whole Harry Potter series/);
  });

  it('omits the comparison when there are no tokens', () => {
    expect(joined(LAYOUTS.tokens(ctx(bare()), 1))).not.toContain('Harry Potter');
  });
});

describe('personality', () => {
  it('shows the label', () => {
    const s = joined(LAYOUTS.personality(ctx(full()), 1));
    expect(s).toContain('Nine-to-Five');
    expect(s).toContain('Operator');
  });
});

describe('outro', () => {
  it('carries the command, the site and the disclaimer', () => {
    const ss = strings(LAYOUTS.outro(ctx(full()), 1));
    expect(ss).toContain('npx @badralz/ccwrapped');
    expect(ss).toContain('ccwrapped.badral.dev');
    expect(ss).toContain('Unofficial. Not affiliated with Anthropic or Spotify.');
  });

  it('shows "N of 52 weeks tracked" when some weeks are empty', () => {
    const s = full();
    const n = s.weeks.filter((w) => w > 0).length;
    expect(joined(LAYOUTS.outro(ctx(s), 1))).toContain(`${n} of 52 weeks tracked`);
  });

  it('caps N at 52', () => {
    const weeks = Array.from({ length: 53 }, (_, i) => (i === 0 ? 0 : 2));
    expect(joined(LAYOUTS.outro(ctx(full({ weeks })), 1))).toContain('52 of 52 weeks tracked');
  });

  it('omits the line when every week has data', () => {
    expect(joined(LAYOUTS.outro(ctx(full({ weeks: new Array(53).fill(1) })), 1))).not.toContain('weeks tracked');
  });

  it('keeps the line when the weekly strip was dropped from the link', () => {
    expect(joined(LAYOUTS.outro(ctx(full({ weeks: [], weeksTracked: 41 })), 1))).toContain('41 of 52 weeks tracked');
    expect(joined(LAYOUTS.outro(ctx(full({ weeks: [], weeksTracked: 52 })), 1))).toContain('52 of 52 weeks tracked');
  });

  it('omits the line when every week has data, strip or not', () => {
    expect(joined(LAYOUTS.outro(ctx(full({ weeks: [], weeksTracked: 53 })), 1))).not.toContain('weeks tracked');
  });
});

describe('paint', () => {
  it('fills rects and text with the slide font', () => {
    const calls: string[] = [];
    const fake2d = {
      fillStyle: '',
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      globalAlpha: 1,
      save: () => calls.push('save'),
      restore: () => calls.push('restore'),
      beginPath: () => calls.push('beginPath'),
      roundRect: (x: number, y: number, w: number, h: number, r: number) =>
        calls.push(`roundRect ${x},${y},${w},${h},${r}`),
      fill: () => calls.push('fill'),
      fillRect(x: number, y: number, w: number, h: number) {
        calls.push(`fillRect ${x},${y},${w},${h} ${this.fillStyle}`);
      },
      fillText(text: string, x: number, y: number) {
        calls.push(`fillText ${text} ${x},${y} ${this.font} ${this.textAlign} ${this.globalAlpha} ${this.fillStyle}`);
      },
    };
    paint(fake2d as unknown as CanvasRenderingContext2D, [
      { op: 'rect', x: 0, y: 0, w: 10, h: 20, fill: '#111111' },
      { op: 'rect', x: 1, y: 2, w: 3, h: 4, fill: '#222222', radius: 5 },
      { op: 'text', x: 60, y: 400, text: 'hi', size: 46, weight: 600, fill: '#333333', align: 'center', alpha: 0.5 },
      { op: 'text', x: 60, y: 400, text: 'hidden', size: 46, weight: 600, fill: '#333333', align: 'left', alpha: 0 },
    ]);
    expect(calls).toContain('fillRect 0,0,10,20 #111111');
    expect(calls).toContain('roundRect 1,2,3,4,5');
    expect(
      calls.some((c) => c.startsWith('fillText hi 60,400 600 46px ScienceGothic') && c.includes('center 0.5')),
    ).toBe(true);
    expect(calls.some((c) => c.includes('hidden'))).toBe(false);
  });
});

describe('formatting helpers', () => {
  it('commas', () => {
    expect(commas(0)).toBe('0');
    expect(commas(999)).toBe('999');
    expect(commas(1_000)).toBe('1,000');
    expect(commas(186_336)).toBe('186,336');
    expect(commas(987_654_321)).toBe('987,654,321');
  });

  it('compact keeps one unit and never counts up wider than the final text', () => {
    expect(compact(999).text).toBe('999');
    expect(compact(3_000).text).toBe('3K');
    expect(compact(12_345).text).toBe('12.3K');
    expect(compact(999_960).text).toBe('1M');
    expect(compact(25_700_000_000).text).toBe('25.7B');
    expect(compact(987_654_321_000_000).text).toBe('988T');
    for (const n of [3_000, 12_345, 25_700_000_000, 987_654_321_000_000]) {
      const c = compact(n);
      expect(c.format(1)).toBe(c.text);
      for (const p of [0, 0.3, 0.77]) expect(c.format(p).length).toBeLessThanOrEqual(c.text.length);
    }
  });

  it('compares against the Harry Potter series', () => {
    expect(comparison(0)).toBeNull();
    expect(comparison(1_400_000)).toBe('≈ 1× the whole Harry Potter series');
    expect(comparison(25_700_000_000)).toBe('≈ 18,000× the whole Harry Potter series');
    expect(comparison(700_000)).toBe('≈ 50% of the whole Harry Potter series');
    expect(comparison(5_000)).toBe('≈ 0.4% of the whole Harry Potter series');
  });

  it('formats dates and ranges', () => {
    expect(monthDay('2026-10-15')).toBe('Oct 15');
    expect(monthDay('2026-09-01')).toBe('Sep 1');
    expect(fromLabel('2026-02-13', '2026-10-15')).toBe('from Oct 15');
    expect(fromLabel('2026-02-13', '2026-02-13')).toBeNull();
    expect(fromLabel('2026-02-13', null)).toBeNull();
  });
});

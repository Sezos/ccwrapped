import { describe, expect, test } from 'vitest';
import {
  DROP_ORDER,
  fitToBudget,
  fromBase64Url,
  PAYLOAD_VERSION,
  PayloadError,
  pack,
  toBase64Url,
  URL_BUDGET,
  unpack,
} from '../../src/shared/payload.js';
import type { WrappedStats } from '../../src/shared/types.js';
import { heavy, typical } from '../fixtures/payload-stats.js';

describe('pack/unpack', () => {
  test('round trips, including Cyrillic and emoji', () => {
    const s = typical();
    expect(unpack(pack(s))).toEqual(s);
  });

  test('round trips null dates and empty weeks', () => {
    const s = { ...typical(), detailFrom: null, tokensFrom: null, weeks: [] };
    expect(unpack(pack(s))).toEqual(s);
  });

  test('carries weeks tracked as a scalar after tokens, so it survives a dropped strip', () => {
    const p = pack(typical());
    expect(p).toHaveLength(19);
    expect(p[18]).toBe(39);
    const dropped = { ...typical(), weeks: [] };
    expect(unpack(pack(dropped)).weeksTracked).toBe(39);
  });

  test('rejects weeks tracked that is out of range or disagrees with the strip', () => {
    const base = pack(typical());
    const withTracked = (v: unknown, weeks: unknown = base[12]) => {
      const p = [...base];
      p[12] = weeks;
      p[18] = v;
      return p;
    };
    for (const v of [undefined, null, 'x', -1, 1.5, 54, Number.NaN, Number.MAX_SAFE_INTEGER + 1, true]) {
      expect(() => unpack(withTracked(v))).toThrow(PayloadError);
      expect(() => unpack(withTracked(v, ''))).toThrow(PayloadError);
    }
    // with the strip present, it must equal the strip's non-zero weeks
    expect(() => unpack(withTracked(38))).toThrow(PayloadError);
    expect(() => unpack(withTracked(40))).toThrow(PayloadError);
    expect(() => unpack(withTracked(39))).not.toThrow();
    // without the strip, any 0..53 is fine
    for (const v of [0, 1, 39, 52, 53]) expect(unpack(withTracked(v, '')).weeksTracked).toBe(v);
  });

  test('first element is the version', () => {
    expect(pack(typical())[0]).toBe(PAYLOAD_VERSION);
  });

  test('marks a newer version as "newer" and everything else as "broken"', () => {
    const p = pack(typical());
    const kind = (a: unknown) => {
      try {
        unpack(a);
      } catch (e) {
        return (e as PayloadError).kind;
      }
      return 'ok';
    };
    expect(kind([2, ...p.slice(1)])).toBe('newer');
    expect(kind([3])).toBe('newer');
    expect(kind([0, ...p.slice(1)])).toBe('broken');
    expect(kind([1.5, ...p.slice(1)])).toBe('broken');
    expect(kind([Number.MAX_SAFE_INTEGER + 2])).toBe('broken');
    expect(kind(p.slice(0, 5))).toBe('broken');
    expect(kind({})).toBe('broken');
    expect(new PayloadError('x').kind).toBe('broken');
  });

  test('rejects wrong version, non-arrays and short arrays', () => {
    const p = pack(typical());
    expect(() => unpack([2, ...p.slice(1)])).toThrow(PayloadError);
    expect(() => unpack({})).toThrow(PayloadError);
    expect(() => unpack(null)).toThrow(PayloadError);
    expect(() => unpack('x')).toThrow(PayloadError);
    expect(() => unpack(p.slice(0, 5))).toThrow(PayloadError);
    expect(() => unpack(p.slice(0, 18))).toThrow(PayloadError);
    expect(() => unpack([...p, 0])).toThrow(PayloadError);
    expect(() => unpack([])).toThrow(PayloadError);
  });

  test('rejects every bad slot value', () => {
    const base = pack(typical());
    const withSlot = (i: number, v: unknown) => {
      const p = [...base];
      p[i] = v;
      return p;
    };
    const badNums = [undefined, 'x', {}, [], Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5, 1e308, true];
    // year
    for (const v of [...badNums, 50, 1999, 2101]) expect(() => unpack(withSlot(1, v))).toThrow(PayloadError);
    // dates: since, busiest (non-null), detailFrom, tokensFrom (nullable)
    for (const i of [2, 3, 4, 10]) {
      for (const v of [...badNums, 365, 366]) {
        if (v === undefined && i !== 10) continue;
        expect(() => unpack(withSlot(i, v))).toThrow(PayloadError);
      }
    }
    expect(() => unpack(withSlot(2, null))).toThrow(PayloadError);
    expect(() => unpack(withSlot(10, null))).toThrow(PayloadError);
    // counts
    for (const i of [5, 6, 7, 8, 9, 11, 17]) {
      for (const v of [...badNums, null, Number.MAX_SAFE_INTEGER + 1]) {
        expect(() => unpack(withSlot(i, v))).toThrow(PayloadError);
      }
    }
    // hours
    const hours = (v: unknown) =>
      withSlot(
        13,
        Array.from({ length: 24 }, (_, i) => (i === 5 ? v : 1)),
      );
    for (const v of [...badNums, null]) expect(() => unpack(hours(v))).toThrow(PayloadError);
    expect(() => unpack(withSlot(13, [1, 2, 3]))).toThrow(PayloadError);
    expect(() => unpack(withSlot(13, Array(25).fill(1)))).toThrow(PayloadError);
    // weeks
    for (const v of ['0123', '9'.repeat(53), '0'.repeat(54), 5, null]) {
      expect(() => unpack(withSlot(12, v))).toThrow(PayloadError);
    }
    // models
    for (const share of [101, -1, 0.5, Number.NaN, '5', null]) {
      expect(() => unpack(withSlot(14, [['m', share]]))).toThrow(PayloadError);
    }
    expect(() => unpack(withSlot(14, Array(5).fill(['m', 10])))).toThrow(PayloadError);
    // tools and projects
    for (const i of [15, 16]) {
      expect(() => unpack(withSlot(i, Array(6).fill(['t', 1])))).toThrow(PayloadError);
      expect(() => unpack(withSlot(i, [['t']]))).toThrow(PayloadError);
      expect(() => unpack(withSlot(i, [[1, 1]]))).toThrow(PayloadError);
      for (const v of [-1, 1.5, 1e308, Number.NaN, '1']) {
        expect(() => unpack(withSlot(i, [['t', v]]))).toThrow(PayloadError);
      }
    }
    // names: empty and over 64 code points, for all three lists
    for (const [i, v] of [
      [14, 10],
      [15, 1],
      [16, 1],
    ] as const) {
      expect(() => unpack(withSlot(i, [['', v]]))).toThrow(PayloadError);
      expect(() => unpack(withSlot(i, [['a'.repeat(65), v]]))).toThrow(PayloadError);
      expect(() => unpack(withSlot(i, [['🚀'.repeat(65), v]]))).toThrow(PayloadError);
      expect(() => unpack(withSlot(i, [['🚀'.repeat(64), v]]))).not.toThrow();
    }
  });

  test('doy 365 is valid only in a leap year', () => {
    const leap = {
      ...typical(),
      year: 2028,
      detailFrom: '2028-02-10',
      tokensFrom: null,
      since: '2028-12-31',
      busiestDay: { date: '2028-12-31', messages: 1 },
    };
    expect(unpack(pack(leap))).toEqual(leap);
    const p = pack(typical());
    p[2] = 365;
    expect(() => unpack(p)).toThrow(PayloadError);
  });

  test('pack throws a plain Error for dates outside the year', () => {
    for (const patch of [
      { since: '2025-12-31' },
      { detailFrom: '2027-01-01' },
      { tokensFrom: '2025-06-01' },
      { busiestDay: { date: '2027-03-03', messages: 1 } },
    ]) {
      const call = () => pack({ ...typical(), ...patch });
      expect(call).toThrow(Error);
      expect(call).not.toThrow(PayloadError);
    }
  });

  test('hostile input never throws a non-PayloadError', () => {
    const junk: unknown[] = [
      [1],
      [1, ...Array(30).fill(null)],
      [1, ...Array(30).fill({})],
      [1, ...Array(30).fill('a')],
      [1, 2026, 0, null, null, 1, 1, 1, 1, 1, 0, 1, '', [], [], [], [], 1, 'extra'],
      [1, 2026, 0, null, null, 1, 1, 1, 1, 1, 0, 1, '', [], [], [], [], 1, 1, 'extra'],
      Object.create(null),
      () => 1,
      Symbol('x'),
    ];
    for (const j of junk) {
      try {
        unpack(j);
      } catch (e) {
        expect(e).toBeInstanceOf(PayloadError);
      }
    }
  });
});

describe('base64url', () => {
  test('round trips all byte values without + / =', () => {
    const b = Uint8Array.from({ length: 256 }, (_, i) => i);
    const s = toBase64Url(b);
    expect(s).not.toMatch(/[+/=]/);
    expect(Array.from(fromBase64Url(s))).toEqual(Array.from(b));
  });

  test('round trips lengths 0..5', () => {
    for (let n = 0; n < 6; n++) {
      const b = Uint8Array.from({ length: n }, (_, i) => 250 - i);
      expect(Array.from(fromBase64Url(toBase64Url(b)))).toEqual(Array.from(b));
    }
  });

  test('throws on bad characters', () => {
    expect(() => fromBase64Url('ab!d')).toThrow(PayloadError);
    expect(() => fromBase64Url('ab+d')).toThrow(PayloadError);
    expect(() => fromBase64Url('a')).toThrow(PayloadError);
  });
});

describe('fitToBudget', () => {
  const toUrl = (s: WrappedStats) => 'x'.repeat(JSON.stringify(pack(s)).length);

  test('typical input is untouched', () => {
    const s = typical();
    const r = fitToBudget(s, () => 'short');
    expect(r.dropped).toEqual([]);
    expect(r.stats).toEqual(s);
  });

  test('exports the drop order', () => {
    expect(DROP_ORDER).toEqual(['weeks', 'tools>3', 'projects>3', 'projectNames12', 'names12']);
  });

  test('drops in order and reports each', () => {
    const s = heavy();
    // budget just reachable after every drop
    const r = fitToBudget(s, (x) => {
      const cp = (n: string) => Array.from(n).length;
      const names = [...x.projects, ...x.tools, ...x.models].reduce((acc, e) => acc + cp(e.name), 0);
      return 'x'.repeat(x.weeks.length * 10 + x.tools.length * 20 + x.projects.length * 20 + names * 2);
    });
    expect(r.dropped).toEqual(['weeks', 'tools>3', 'projects>3', 'projectNames12', 'names12']);
    expect(r.stats.weeks).toEqual([]);
    expect(r.stats.tools).toHaveLength(3);
    expect(r.stats.projects).toHaveLength(3);
    for (const p of r.stats.projects) expect(Array.from(p.name).length).toBeLessThanOrEqual(12);
  });

  test('stops as soon as the url fits', () => {
    const s = heavy();
    const r = fitToBudget(s, (x) => 'x'.repeat(x.weeks.length === 0 ? 100 : 1000));
    expect(r.dropped).toEqual(['weeks']);
    expect(r.stats.tools).toHaveLength(5);
  });

  test('truncates names by code point, not UTF-16 unit', () => {
    const s = { ...typical(), weeks: [], projects: [{ name: '🚀'.repeat(20), prompts: 1 }] };
    const r = fitToBudget(s, (x) => 'x'.repeat(Array.from(x.projects[0].name).length > 12 ? 1000 : 10));
    expect(r.stats.projects[0].name).toBe('🚀'.repeat(12));
    expect(r.dropped).toEqual(['projectNames12']);
  });

  test('truncates model and tool names last and ends within budget', () => {
    const s = {
      ...typical(),
      tools: [{ name: 'T'.repeat(60), count: 1 }],
      models: [{ name: 'm'.repeat(60), share: 100 }],
    };
    const r = fitToBudget(s, (x) => 'x'.repeat(x.tools[0].name.length + x.models[0].name.length > 24 ? 1000 : 10));
    expect(r.dropped.at(-1)).toBe('names12');
    expect(r.stats.tools[0].name).toHaveLength(12);
    expect(r.stats.models[0].name).toHaveLength(12);
    expect(r.overBudget).toBe(false);
  });

  test('flags overBudget when nothing more can be dropped', () => {
    const r = fitToBudget(heavy(), () => 'x'.repeat(1000));
    expect(r.dropped).toEqual([...DROP_ORDER]);
    expect(r.overBudget).toBe(true);
    expect(fitToBudget(typical(), () => 'short').overBudget).toBe(false);
  });

  test('uses URL_BUDGET', () => {
    expect(URL_BUDGET).toBe(400);
    expect(toUrl(typical()).length).toBeGreaterThan(0);
  });
});

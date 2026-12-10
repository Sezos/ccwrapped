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

  test('first element is the version', () => {
    expect(pack(typical())[0]).toBe(PAYLOAD_VERSION);
  });

  test('rejects wrong version, non-arrays and short arrays', () => {
    const p = pack(typical());
    expect(() => unpack([2, ...p.slice(1)])).toThrow(PayloadError);
    expect(() => unpack({})).toThrow(PayloadError);
    expect(() => unpack(null)).toThrow(PayloadError);
    expect(() => unpack('x')).toThrow(PayloadError);
    expect(() => unpack(p.slice(0, 5))).toThrow(PayloadError);
    expect(() => unpack([])).toThrow(PayloadError);
  });

  test('rejects bad types and lengths with PayloadError only', () => {
    const base = pack(typical());
    const bad = (i: number, v: unknown) => {
      const p = [...base];
      p[i] = v;
      return p;
    };
    for (let i = 1; i < base.length; i++) {
      for (const v of [undefined, null, 'x', {}, [], [[]], Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5, 1e9, true]) {
        try {
          unpack(bad(i, v));
        } catch (e) {
          expect(e).toBeInstanceOf(PayloadError);
        }
      }
    }
    // specific must-throw cases
    expect(() => unpack([...base.slice(0, 5), 'many', ...base.slice(6)])).toThrow(PayloadError);
    const hoursIdx = base.findIndex((v) => Array.isArray(v) && v.length === 24);
    expect(() => unpack(bad(hoursIdx, [1, 2, 3]))).toThrow(PayloadError);
    expect(() => unpack(bad(hoursIdx, Array(24).fill('a')))).toThrow(PayloadError);
    expect(() => unpack(bad(hoursIdx, Array(24).fill(Number.NaN)))).toThrow(PayloadError);
    const weeksIdx = base.findIndex((v) => typeof v === 'string' && v.length === 53);
    expect(() => unpack(bad(weeksIdx, '0123'))).toThrow(PayloadError);
    expect(() => unpack(bad(weeksIdx, '9'.repeat(53)))).toThrow(PayloadError);
    const modelsIdx = hoursIdx + 1;
    expect(() => unpack(bad(modelsIdx, Array(5).fill(['m', 0.1])))).toThrow(PayloadError);
    expect(() => unpack(bad(modelsIdx + 1, Array(6).fill(['t', 1])))).toThrow(PayloadError);
    expect(() => unpack(bad(modelsIdx + 1, [['t']]))).toThrow(PayloadError);
    expect(() => unpack(bad(modelsIdx + 2, [[1, 1]]))).toThrow(PayloadError);
  });

  test('hostile input never throws a non-PayloadError', () => {
    const junk: unknown[] = [
      [1],
      [1, ...Array(30).fill(null)],
      [1, ...Array(30).fill({})],
      [1, ...Array(30).fill('a')],
      [1, 2026, 0, null, null, 1, 1, 1, 1, 1, 0, 1, '', [], [], [], [], 1, 'extra'],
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
    expect(DROP_ORDER).toEqual(['weeks', 'tools>3', 'projects>3', 'projectNames12']);
  });

  test('drops in order and reports each', () => {
    const s = heavy();
    // budget just reachable after every drop
    const r = fitToBudget(s, (x) => {
      const names = x.projects.reduce((a, p) => a + Array.from(p.name).length, 0);
      return 'x'.repeat(x.weeks.length * 10 + x.tools.length * 50 + x.projects.length * 50 + names * 2);
    });
    expect(r.dropped).toEqual(['weeks', 'tools>3', 'projects>3', 'projectNames12']);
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

  test('uses URL_BUDGET', () => {
    expect(URL_BUDGET).toBe(400);
    expect(toUrl(typical()).length).toBeGreaterThan(0);
  });
});

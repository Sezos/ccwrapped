import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildLink } from '../../src/link.js';
import { PayloadError, toBase64Url } from '../../src/shared/payload.js';
import type { WrappedStats } from '../../src/shared/types.js';
import { decodeFragment } from '../src/decode.js';

const stats: WrappedStats = {
  year: 2026,
  since: '2026-02-03',
  detailFrom: '2026-02-10',
  tokensFrom: '2026-03-01',
  messages: 1234,
  sessions: 56,
  prompts: 789,
  activeDays: 88,
  longestStreak: 9,
  busiestDay: { date: '2026-05-05', messages: 321 },
  weeks: Array.from({ length: 53 }, (_, i) => i % 4),
  weeksTracked: 39,
  hours: Array.from({ length: 24 }, (_, i) => i * 3),
  models: [{ name: 'model-a', share: 70 }],
  tools: [{ name: 'Read', count: 400 }],
  projects: [{ name: 'demo-app', prompts: 120 }],
  tokens: 5_000_000,
};

const hashOf = (url: string) => url.slice(url.indexOf('#'));

describe('decodeFragment', () => {
  it('round-trips a link made by buildLink', async () => {
    const { url, stats: sent } = buildLink(stats);
    expect(await decodeFragment(hashOf(url))).toEqual(sent);
  });

  it('accepts a payload without the leading #', async () => {
    const { url, stats: sent } = buildLink(stats);
    expect(await decodeFragment(hashOf(url).slice(1))).toEqual(sent);
  });

  for (const bad of ['', '#', '#abc']) {
    it(`rejects ${JSON.stringify(bad)} with PayloadError`, async () => {
      await expect(decodeFragment(bad)).rejects.toBeInstanceOf(PayloadError);
    });
  }

  it('rejects a link cut in half with PayloadError', async () => {
    const { url } = buildLink(stats);
    const h = hashOf(url);
    await expect(decodeFragment(h.slice(0, Math.floor(h.length / 2)))).rejects.toBeInstanceOf(PayloadError);
  });

  // DO NOT EDIT this fixture or relax this test. v1 links must decode forever: `npx` caches keep
  // old CLI versions around, and those keep printing v1 links long after a newer CLI ships. A new
  // payload layout takes a new version number; the site keeps a v1 decoder alongside it.
  it('decodes a frozen v1 link exactly (old npx caches keep producing them)', async () => {
    const V1 =
      '#lY07CsMwFATvonoC76cn6RpphQuD3cXY96-CTS6QhSl2it2pmFjiTgh1oOZBTVof9M4tAjeliJr_TWEKTj5DaEU7plhgDZf71xMfhBGV6FSlBrWRQjqZ5FiYsxzntn9ea6HJ8oj3vm6FkF_d9uN8rddVULtVlSf4WL4';
    expect(await decodeFragment(V1)).toEqual(stats);
  });

  it('rejects a version-2 payload', async () => {
    const json = new TextEncoder().encode(JSON.stringify([2, 2026]));
    await expect(decodeFragment(`#${toBase64Url(deflateRawSync(json))}`)).rejects.toBeInstanceOf(PayloadError);
  });

  it('rejects valid deflate that is not JSON', async () => {
    const h = `#${toBase64Url(deflateRawSync(new TextEncoder().encode('not json')))}`;
    await expect(decodeFragment(h)).rejects.toBeInstanceOf(PayloadError);
  });

  it('rejects a decompression bomb above the size cap', async () => {
    const big = new TextEncoder().encode(JSON.stringify(['a'.repeat(1_000_000)]));
    const h = `#${toBase64Url(deflateRawSync(big, { level: 9 }))}`;
    expect(h.length).toBeLessThan(5000);
    await expect(decodeFragment(h)).rejects.toBeInstanceOf(PayloadError);
  });
});

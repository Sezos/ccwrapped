import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readStatsCache } from '../../src/scan/cache.js';

const fixture = new URL('../fixtures/stats-cache.json', import.meta.url).pathname;

const tmpFile = async (content: string): Promise<string> => {
  const p = join(await mkdtemp(join(tmpdir(), 'ccw-cache-')), 'stats-cache.json');
  await writeFile(p, content);
  return p;
};

describe('readStatsCache', () => {
  it('maps activity and sums model tokens per day', async () => {
    const m = await readStatsCache(fixture);
    expect(m.get('2031-03-01')).toEqual({ messages: 120, sessions: 3, tokens: 1250 });
    expect(m.get('2031-03-02')).toEqual({ messages: 75, sessions: 2, tokens: 400 });
  });

  it('gives tokens null when the day has no token entry', async () => {
    expect((await readStatsCache(fixture)).get('2031-03-03')).toEqual({
      messages: 9,
      sessions: 1,
      tokens: null,
    });
  });

  it('skips invalid dates and non-numeric counts', async () => {
    const m = await readStatsCache(fixture);
    expect([...m.keys()]).toEqual(['2031-03-01', '2031-03-02', '2031-03-03']);
  });

  it('returns an empty map for missing file, bad JSON, or non-array activity', async () => {
    expect((await readStatsCache('/nonexistent/x.json')).size).toBe(0);
    expect((await readStatsCache(await tmpFile('{nope'))).size).toBe(0);
    expect((await readStatsCache(await tmpFile('{"dailyActivity":{}}'))).size).toBe(0);
    expect((await readStatsCache(await tmpFile('null'))).size).toBe(0);
  });
});

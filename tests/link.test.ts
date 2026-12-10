import { inflateRawSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { buildLink } from '../src/link.js';
import { fromBase64Url, SITE_ORIGIN, URL_BUDGET, unpack } from '../src/shared/payload.js';
import { heavy, typical } from './fixtures/payload-stats.js';

function decode(url: string) {
  const frag = url.slice(`${SITE_ORIGIN}/#`.length);
  return unpack(JSON.parse(inflateRawSync(fromBase64Url(frag)).toString('utf8')));
}

test('typical input fits with nothing dropped and decodes back', () => {
  const r = buildLink(typical());
  expect(r.dropped).toEqual([]);
  expect(r.url.startsWith(`${SITE_ORIGIN}/#`)).toBe(true);
  expect(r.url.length).toBeLessThanOrEqual(URL_BUDGET);
  expect(decode(r.url)).toEqual(typical());
});

test('heavy input stays within the budget', () => {
  const r = buildLink(heavy());
  expect(r.url.length).toBeLessThanOrEqual(URL_BUDGET);
  expect(r.url.startsWith(`${SITE_ORIGIN}/#`)).toBe(true);
  expect(decode(r.url)).toEqual(r.stats);
});

test('every name is cut to 64 code points before packing', () => {
  const s = typical();
  const long = '🚀'.repeat(100);
  s.models = [{ name: long, share: 100 }];
  s.tools = [{ name: long, count: 5 }];
  s.projects = [{ name: long, prompts: 5 }];
  const r = buildLink(s);
  for (const n of [r.stats.models[0].name, r.stats.tools[0].name, r.stats.projects[0].name]) {
    expect(Array.from(n).length).toBeLessThanOrEqual(64);
  }
  expect(decode(r.url)).toEqual(r.stats);
});

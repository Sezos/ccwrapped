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

import { deflateRawSync } from 'node:zlib';
import { fitToBudget, pack, SITE_ORIGIN, toBase64Url } from './shared/payload.js';
import type { WrappedStats } from './shared/types.js';

function toUrl(s: WrappedStats): string {
  const json = new TextEncoder().encode(JSON.stringify(pack(s)));
  return `${SITE_ORIGIN}/#${toBase64Url(deflateRawSync(json, { level: 9 }))}`;
}

/** Packs the stats into a URL fragment (raw deflate of the JSON, base64url), dropping detail to fit the budget. */
export function buildLink(s: WrappedStats): {
  url: string;
  stats: WrappedStats;
  dropped: string[];
  overBudget: boolean;
} {
  return fitToBudget(s, toUrl);
}

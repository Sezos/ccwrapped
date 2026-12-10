import { deflateRawSync } from 'node:zlib';
import { fitToBudget, pack, SITE_ORIGIN, toBase64Url } from './shared/payload.js';
import type { WrappedStats } from './shared/types.js';

function toUrl(s: WrappedStats): string {
  const json = new TextEncoder().encode(JSON.stringify(pack(s)));
  return `${SITE_ORIGIN}/#${toBase64Url(deflateRawSync(json, { level: 9 }))}`;
}

const MAX_NAME = 64;

const cut = (name: string): string => {
  const cps = Array.from(name);
  return cps.length > MAX_NAME ? cps.slice(0, MAX_NAME).join('') : name;
};

/** Names come from the user's files; cap them so one odd name can't blow up the link. */
function capNames(s: WrappedStats): WrappedStats {
  return {
    ...s,
    models: s.models.map((m) => ({ ...m, name: cut(m.name) })),
    tools: s.tools.map((t) => ({ ...t, name: cut(t.name) })),
    projects: s.projects.map((p) => ({ ...p, name: cut(p.name) })),
  };
}

/** Packs the stats into a URL fragment (raw deflate of the JSON, base64url), dropping detail to fit the budget. */
export function buildLink(s: WrappedStats): {
  url: string;
  stats: WrappedStats;
  dropped: string[];
  overBudget: boolean;
} {
  return fitToBudget(capNames(s), toUrl);
}

// Shared with the browser site: no node: imports and no Buffer here.

import { dayOfYear, keyFromDayOfYear } from './day.js';
import type { WrappedStats } from './types.js';

export const PAYLOAD_VERSION = 1;
export const SITE_ORIGIN = 'https://ccwrapped.badral.dev';
export const URL_BUDGET = 400;

export class PayloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PayloadError';
  }
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64_INDEX = new Map<string, number>(Array.from(B64, (c, i) => [c, i]));

export function toBase64Url(b: Uint8Array): string {
  let out = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    if (i + 1 < b.length) out += B64[(n >> 6) & 63];
    if (i + 2 < b.length) out += B64[n & 63];
  }
  return out;
}

export function fromBase64Url(s: string): Uint8Array {
  if (typeof s !== 'string') throw new PayloadError('not a string');
  if (s.length % 4 === 1) throw new PayloadError('bad base64url length');
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < s.length; i += 4) {
    let n = 0;
    let chars = 0;
    for (let j = 0; j < 4; j++) {
      const c = s[i + j];
      let v = 0;
      if (c !== undefined) {
        const idx = B64_INDEX.get(c);
        if (idx === undefined) throw new PayloadError('bad base64url character');
        v = idx;
        chars++;
      }
      n = (n << 6) | v;
    }
    out[o++] = (n >> 16) & 255;
    if (chars > 2) out[o++] = (n >> 8) & 255;
    if (chars > 3) out[o++] = n & 255;
  }
  return out;
}

/**
 * Positional layout:
 * [version, year, since, detailFrom, tokensFrom, messages, sessions, prompts, activeDays,
 *  longestStreak, busiestDoy, busiestMessages, weeks (base-4 string), hours, models, tools,
 *  projects, tokens]. Dates are zero-based day-of-year relative to year.
 */
export function pack(s: WrappedStats): unknown[] {
  const doy = (k: string | null) => (k === null ? null : dayOfYear(k));
  return [
    PAYLOAD_VERSION,
    s.year,
    doy(s.since),
    doy(s.detailFrom),
    doy(s.tokensFrom),
    s.messages,
    s.sessions,
    s.prompts,
    s.activeDays,
    s.longestStreak,
    doy(s.busiestDay.date),
    s.busiestDay.messages,
    s.weeks.join(''),
    s.hours,
    s.models.map((m) => [m.name, m.share]),
    s.tools.map((t) => [t.name, t.count]),
    s.projects.map((p) => [p.name, p.prompts]),
    s.tokens,
  ];
}

const bad = (what: string): never => {
  throw new PayloadError(`invalid payload: ${what}`);
};

function num(v: unknown, what: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) bad(what);
  return v as number;
}

function int(v: unknown, what: string, max = Number.MAX_SAFE_INTEGER): number {
  const n = num(v, what);
  if (!Number.isInteger(n) || n < 0 || n > max) bad(what);
  return n;
}

function str(v: unknown, what: string): string {
  if (typeof v !== 'string') bad(what);
  return v as string;
}

function list(v: unknown, what: string, max: number): unknown[] {
  if (!Array.isArray(v) || v.length > max) bad(what);
  return v as unknown[];
}

function pair(v: unknown, what: string): [unknown, unknown] {
  if (!Array.isArray(v) || v.length !== 2) bad(what);
  return [(v as unknown[])[0], (v as unknown[])[1]];
}

export function unpack(a: unknown): WrappedStats {
  try {
    return unpackUnchecked(a);
  } catch (e) {
    if (e instanceof PayloadError) throw e;
    throw new PayloadError('invalid payload');
  }
}

function unpackUnchecked(a: unknown): WrappedStats {
  if (!Array.isArray(a)) return bad('not an array');
  if (a.length !== 18) bad('wrong length');
  if (a[0] !== PAYLOAD_VERSION) bad('unsupported version');
  const year = int(a[1], 'year', 9999);
  const date = (v: unknown, what: string) => keyFromDayOfYear(year, int(v, what, 366));
  const optDate = (v: unknown, what: string) => (v === null ? null : date(v, what));

  const weeksRaw = str(a[12], 'weeks');
  if (!(weeksRaw.length === 0 || (weeksRaw.length === 53 && /^[0-3]+$/.test(weeksRaw)))) bad('weeks');
  const weeks = Array.from(weeksRaw, Number);

  const hoursRaw = list(a[13], 'hours', 24);
  if (hoursRaw.length !== 24) bad('hours');
  const hours = hoursRaw.map((h) => num(h, 'hours'));

  const models = list(a[14], 'models', 4).map((m) => {
    const [name, share] = pair(m, 'model');
    return { name: str(name, 'model name'), share: num(share, 'model share') };
  });
  const tools = list(a[15], 'tools', 5).map((t) => {
    const [name, count] = pair(t, 'tool');
    return { name: str(name, 'tool name'), count: num(count, 'tool count') };
  });
  const projects = list(a[16], 'projects', 5).map((p) => {
    const [name, prompts] = pair(p, 'project');
    return { name: str(name, 'project name'), prompts: num(prompts, 'project prompts') };
  });

  return {
    year,
    since: date(a[2], 'since'),
    detailFrom: optDate(a[3], 'detailFrom'),
    tokensFrom: optDate(a[4], 'tokensFrom'),
    messages: num(a[5], 'messages'),
    sessions: num(a[6], 'sessions'),
    prompts: num(a[7], 'prompts'),
    activeDays: num(a[8], 'activeDays'),
    longestStreak: num(a[9], 'longestStreak'),
    busiestDay: { date: date(a[10], 'busiest date'), messages: num(a[11], 'busiest messages') },
    weeks,
    hours,
    models,
    tools,
    projects,
    tokens: num(a[17], 'tokens'),
  };
}

export const DROP_ORDER: readonly string[] = ['weeks', 'tools>3', 'projects>3', 'projectNames12'];

const truncate = (name: string, n: number) => {
  const cps = Array.from(name);
  return cps.length > n ? cps.slice(0, n).join('') : name;
};

/** Apply drops in DROP_ORDER until the URL fits; each drop is only reported if it changed something. */
export function fitToBudget(
  s: WrappedStats,
  toUrl: (s: WrappedStats) => string,
): { url: string; stats: WrappedStats; dropped: string[] } {
  let stats = s;
  let url = toUrl(stats);
  const dropped: string[] = [];
  const steps: Record<string, (x: WrappedStats) => WrappedStats | null> = {
    weeks: (x) => (x.weeks.length ? { ...x, weeks: [] } : null),
    'tools>3': (x) => (x.tools.length > 3 ? { ...x, tools: x.tools.slice(0, 3) } : null),
    'projects>3': (x) => (x.projects.length > 3 ? { ...x, projects: x.projects.slice(0, 3) } : null),
    projectNames12: (x) =>
      x.projects.some((p) => Array.from(p.name).length > 12)
        ? { ...x, projects: x.projects.map((p) => ({ ...p, name: truncate(p.name, 12) })) }
        : null,
  };
  for (const step of DROP_ORDER) {
    if (url.length <= URL_BUDGET) break;
    const next = steps[step](stats);
    if (!next) continue;
    stats = next;
    url = toUrl(stats);
    dropped.push(step);
  }
  return { url, stats, dropped };
}

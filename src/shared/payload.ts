// Shared with the browser site: no node: imports and no Buffer here.

import { dayOfYear, keyFromDayOfYear } from './day.js';
import type { WrappedStats } from './types.js';

export const PAYLOAD_VERSION = 1;
export const SITE_ORIGIN = 'https://ccwrapped.badral.dev';
export const URL_BUDGET = 400;

/**
 * Why a link didn't decode, so the site can say something useful:
 * - `broken`: cut off, mangled or not ours (the default).
 * - `newer`: made by a newer ccwrapped than this copy of the site knows (reload, or try later).
 * - `old-browser`: this browser can't inflate the link (no `DecompressionStream('deflate-raw')`).
 */
export type PayloadErrorKind = 'broken' | 'newer' | 'old-browser';

export class PayloadError extends Error {
  readonly kind: PayloadErrorKind;
  constructor(message: string, kind: PayloadErrorKind = 'broken') {
    super(message);
    this.name = 'PayloadError';
    this.kind = kind;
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

function daysInYear(y: number): number {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365;
}

/**
 * Positional layout:
 * [version, year, since, detailFrom, tokensFrom, messages, sessions, prompts, activeDays,
 *  longestStreak, busiestDoy, busiestMessages, weeks (base-4 string), hours, models, tools,
 *  projects, tokens, weeksTracked]. Dates are zero-based day-of-year relative to year.
 *
 * v1 links live forever: `npx` caches keep old CLI versions around, and those keep printing
 * v1 links long after a newer CLI ships. A future layout must take a new version number, and
 * the site must keep decoding every v1 link exactly as it does now (see the frozen v1 fixture
 * in site/tests/decode.test.ts).
 */
export function pack(s: WrappedStats): unknown[] {
  const doy = (k: string | null) => {
    if (k === null) return null;
    const d = dayOfYear(k);
    if (!k.startsWith(`${s.year}-`) || d < 0 || d >= daysInYear(s.year)) {
      throw new Error(`pack: date ${k} is outside year ${s.year}`);
    }
    return d;
  };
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
    s.weeksTracked,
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

function name(v: unknown, what: string): string {
  const s = str(v, what);
  const n = Array.from(s).length;
  if (n < 1 || n > 64) bad(what);
  return s;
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
  // Checked before the length: a newer layout may have any shape after its version.
  if (Number.isSafeInteger(a[0]) && (a[0] as number) > PAYLOAD_VERSION) {
    throw new PayloadError(`payload version ${a[0]} is newer than ${PAYLOAD_VERSION}`, 'newer');
  }
  if (a.length !== 19) bad('wrong length');
  if (a[0] !== PAYLOAD_VERSION) bad('unsupported version');
  const year = int(a[1], 'year', 2100);
  if (year < 2000) bad('year');
  const date = (v: unknown, what: string) => keyFromDayOfYear(year, int(v, what, daysInYear(year) - 1));
  const optDate = (v: unknown, what: string) => (v === null ? null : date(v, what));

  const weeksRaw = str(a[12], 'weeks');
  if (!(weeksRaw.length === 0 || (weeksRaw.length === 53 && /^[0-3]+$/.test(weeksRaw)))) bad('weeks');
  const weeks = Array.from(weeksRaw, Number);
  const weeksTracked = int(a[18], 'weeksTracked', 53);
  if (weeks.length > 0 && weeksTracked !== weeks.filter((w) => w > 0).length) bad('weeksTracked');

  const hoursRaw = list(a[13], 'hours', 24);
  if (hoursRaw.length !== 24) bad('hours');
  const hours = hoursRaw.map((h) => int(h, 'hours'));

  const models = list(a[14], 'models', 4).map((m) => {
    const [nm, share] = pair(m, 'model');
    return { name: name(nm, 'model name'), share: int(share, 'model share', 100) };
  });
  const tools = list(a[15], 'tools', 5).map((t) => {
    const [nm, count] = pair(t, 'tool');
    return { name: name(nm, 'tool name'), count: int(count, 'tool count') };
  });
  const projects = list(a[16], 'projects', 5).map((p) => {
    const [nm, prompts] = pair(p, 'project');
    return { name: name(nm, 'project name'), prompts: int(prompts, 'project prompts') };
  });

  return {
    year,
    since: date(a[2], 'since'),
    detailFrom: optDate(a[3], 'detailFrom'),
    tokensFrom: optDate(a[4], 'tokensFrom'),
    messages: int(a[5], 'messages'),
    sessions: int(a[6], 'sessions'),
    prompts: int(a[7], 'prompts'),
    activeDays: int(a[8], 'activeDays'),
    longestStreak: int(a[9], 'longestStreak'),
    busiestDay: { date: date(a[10], 'busiest date'), messages: int(a[11], 'busiest messages') },
    weeks,
    weeksTracked,
    hours,
    models,
    tools,
    projects,
    tokens: int(a[17], 'tokens'),
  };
}

export const DROP_ORDER: readonly string[] = ['weeks', 'tools>3', 'projects>3', 'projectNames12', 'names12'];

const truncate = (name: string, n: number) => {
  const cps = Array.from(name);
  return cps.length > n ? cps.slice(0, n).join('') : name;
};

/** Apply drops in DROP_ORDER until the URL fits; each drop is only reported if it changed something. */
export function fitToBudget(
  s: WrappedStats,
  toUrl: (s: WrappedStats) => string,
): { url: string; stats: WrappedStats; dropped: string[]; overBudget: boolean } {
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
    names12: (x) =>
      [...x.models, ...x.tools].some((e) => Array.from(e.name).length > 12)
        ? {
            ...x,
            models: x.models.map((m) => ({ ...m, name: truncate(m.name, 12) })),
            tools: x.tools.map((c) => ({ ...c, name: truncate(c.name, 12) })),
          }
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
  return { url, stats, dropped, overBudget: url.length > URL_BUDGET };
}

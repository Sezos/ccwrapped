import { readFile } from 'node:fs/promises';

export interface CacheDay {
  messages: number;
  sessions: number;
  /** null when dailyModelTokens has no entry for the day. */
  tokens: number | null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Reads Claude Code's stats-cache.json into per-day totals. Empty map if missing, unreadable or malformed. */
export async function readStatsCache(path: string): Promise<Map<string, CacheDay>> {
  const out = new Map<string, CacheDay>();
  let root: unknown;
  try {
    root = JSON.parse(await readFile(path, 'utf8'));
  } catch {
    return out;
  }
  if (!isObj(root) || !Array.isArray(root.dailyActivity)) return out;

  const tokens = new Map<string, number>();
  if (Array.isArray(root.dailyModelTokens)) {
    for (const e of root.dailyModelTokens) {
      if (!isObj(e) || typeof e.date !== 'string' || !isObj(e.tokensByModel)) continue;
      let sum = 0;
      for (const n of Object.values(e.tokensByModel)) if (isNum(n)) sum += n;
      tokens.set(e.date, (tokens.get(e.date) ?? 0) + sum);
    }
  }

  for (const e of root.dailyActivity) {
    if (!isObj(e) || typeof e.date !== 'string' || !DAY.test(e.date)) continue;
    if (!isNum(e.messageCount) || !isNum(e.sessionCount)) continue;
    out.set(e.date, {
      messages: e.messageCount,
      sessions: e.sessionCount,
      tokens: tokens.get(e.date) ?? null,
    });
  }
  return out;
}

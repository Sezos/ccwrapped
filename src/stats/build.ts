import type { TranscriptStats } from '../scan/accumulate.js';
import type { CacheDay } from '../scan/cache.js';
import { addDays, dayOfYear } from '../shared/day.js';
import type { WrappedStats } from '../shared/types.js';
import { friendlyModel, friendlyTool } from './names.js';

const byCountThenName = (a: { count: number; name: string }, b: { count: number; name: string }): number =>
  b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

function mergeNames(src: Map<string, number>, friendly: (raw: string) => string | null): Map<string, number> {
  const out = new Map<string, number>();
  for (const [raw, n] of src) {
    const name = friendly(raw);
    if (name !== null) out.set(name, (out.get(name) ?? 0) + n);
  }
  return out;
}

const ranked = (m: Map<string, number>): { name: string; count: number }[] =>
  [...m].map(([name, count]) => ({ name, count })).sort(byCountThenName);

function tertiles(weekTotals: number[]): number[] {
  const values = weekTotals.filter((v) => v > 0).sort((a, b) => a - b);
  const n = values.length;
  const t1 = values[Math.ceil(n / 3) - 1];
  const t2 = values[Math.ceil((2 * n) / 3) - 1];
  return weekTotals.map((v) => {
    if (v === 0) return 0;
    if (n === 1) return 3;
    return v <= t1 ? 1 : v <= t2 ? 2 : 3;
  });
}

export function buildStats(
  t: TranscriptStats,
  cache: Map<string, CacheDay>,
  o: { year: number; hideProjects: boolean },
): WrappedStats | null {
  const prefix = `${o.year}-`;
  const active = new Map<string, number>();
  let sessions = t.sessions;
  let tokens = 0;
  let prompts = 0;
  let detailFrom: string | null = null;
  let tokensFrom: string | null = null;
  const noteTokens = (day: string, n: number): void => {
    if (tokensFrom === null || day < tokensFrom) tokensFrom = day;
    tokens += n;
  };

  for (const [day, d] of t.days) {
    if (!day.startsWith(prefix) || d.messages <= 0) continue;
    active.set(day, d.messages);
    prompts += d.prompts;
    if (detailFrom === null || day < detailFrom) detailFrom = day;
    if (d.tokens > 0) noteTokens(day, d.tokens);
  }
  for (const [day, c] of cache) {
    if (!day.startsWith(prefix) || c.messages <= 0 || active.has(day)) continue;
    active.set(day, c.messages);
    sessions += c.sessions;
    if (c.tokens !== null && c.tokens > 0) noteTokens(day, c.tokens);
  }
  if (active.size === 0) return null;

  const days = [...active.keys()].sort();
  let messages = 0;
  let busiest = { date: days[0], messages: 0 };
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  const weekTotals: number[] = new Array(53).fill(0);
  for (const day of days) {
    const n = active.get(day) ?? 0;
    messages += n;
    if (n > busiest.messages) busiest = { date: day, messages: n };
    run = prev !== null && addDays(prev, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = day;
    weekTotals[Math.floor(dayOfYear(day) / 7)] += n;
  }

  const modelCounts = mergeNames(t.models, friendlyModel);
  const modelTotal = [...modelCounts.values()].reduce((a, b) => a + b, 0);
  const models = ranked(modelCounts)
    .slice(0, 4)
    .map(({ name, count }) => ({ name, share: Math.floor((count * 100) / modelTotal) }));

  return {
    year: o.year,
    since: days[0],
    detailFrom,
    tokensFrom,
    messages,
    sessions,
    prompts,
    activeDays: days.length,
    longestStreak: longest,
    busiestDay: busiest,
    weeks: tertiles(weekTotals),
    weeksTracked: weekTotals.filter((v) => v > 0).length,
    hours: [...t.hours],
    models,
    tools: ranked(mergeNames(t.tools, friendlyTool)).slice(0, 5),
    projects: o.hideProjects
      ? []
      : ranked(t.projects)
          .slice(0, 5)
          .map(({ name, count }) => ({ name, prompts: count })),
    tokens,
  };
}

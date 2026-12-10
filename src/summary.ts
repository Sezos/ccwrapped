import type { WrappedStats } from './shared/types.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const num = (n: number): string => n.toLocaleString('en-US');

function shortDate(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

function peakHour(hours: number[]): string | null {
  let best = -1;
  let at = -1;
  hours.forEach((v, h) => {
    if (v > best) {
      best = v;
      at = h;
    }
  });
  if (at < 0 || best <= 0) return null;
  return `${at % 12 || 12} ${at < 12 ? 'am' : 'pm'}`;
}

/** The three-line text summary printed above the link. */
export function summaryLines(s: WrappedStats): string[] {
  const peak = peakHour(s.hours);
  const third = [
    peak === null ? null : `Peak hour ${peak}`,
    s.models[0]?.name ?? null,
    s.tools[0] ? `${s.tools[0].name} ×${num(s.tools[0].count)}` : null,
  ].filter((x): x is string => x !== null);
  const lines = [
    `ccwrapped · ${s.year} (since ${shortDate(s.since)})`,
    `${num(s.messages)} messages · ${num(s.sessions)} sessions · ${s.longestStreak}-day streak`,
  ];
  if (third.length > 0) lines.push(third.join(' · '));
  return lines;
}

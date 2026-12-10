// Shared with the browser site: no node: imports here.
import type { WrappedStats } from './types.js';

const WINDOW = 3;

function adjectiveFor(hours: number[]): string {
  let bestStart = 0;
  let best = -1;
  for (let start = 0; start < 24; start++) {
    let sum = 0;
    for (let i = 0; i < WINDOW; i++) sum += hours[(start + i) % 24] ?? 0;
    if (sum > best) {
      best = sum;
      bestStart = start;
    }
  }
  if (best <= 0) return 'Nine-to-Five';
  // Classify by the window's middle hour, so a lone peak reads as itself.
  const mid = (bestStart + 1) % 24;
  if (mid < 5) return 'Night-Shift';
  if (mid < 9) return 'Early-Bird';
  if (mid < 18) return 'Nine-to-Five';
  return 'After-Hours';
}

type Group = { noun: string; match: (name: string) => boolean };

const exact = (...names: string[]) => {
  const set = new Set(names);
  return (name: string) => set.has(name);
};

// Listing order doubles as the tie-break order.
const GROUPS: Group[] = [
  { noun: 'Operator', match: exact('Bash') },
  { noun: 'Architect', match: exact('Edit', 'Write', 'MultiEdit', 'NotebookEdit') },
  { noun: 'Conductor', match: exact('Agent', 'Task') },
  { noun: 'Detective', match: exact('Read', 'Grep', 'Glob') },
  { noun: 'Tester', match: (name) => /browser|chrome|playwright/i.test(name) },
];

function nounFor(tools: WrappedStats['tools']): string {
  let bestNoun = 'Explorer';
  let best = 0;
  for (const g of GROUPS) {
    let sum = 0;
    for (const t of tools) if (g.match(t.name)) sum += t.count;
    if (sum > best) {
      best = sum;
      bestNoun = g.noun;
    }
  }
  return bestNoun;
}

export function personality(s: WrappedStats): { adjective: string; noun: string } {
  return { adjective: adjectiveFor(s.hours), noun: nounFor(s.tools) };
}

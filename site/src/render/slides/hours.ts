import { personality } from '@shared/personality.js';
import type { DrawOp, SlideLayout } from '../ops.js';
import {
  chrome,
  fitLine,
  fromLabel,
  HEAVY,
  heroWithUnit,
  hour12,
  LIGHT,
  palette,
  phase,
  rangeLine,
  reveal,
  text,
  tint,
  WIDTH,
  X0,
} from './kit.js';

/** Playful label for the time-of-day adjective. The emoji falls back to the system emoji font. */
const LABELS: Record<string, string> = {
  'Night-Shift': 'Night owl 🦉',
  'Early-Bird': 'Early bird ☀️',
  'Nine-to-Five': 'Office hours',
  'After-Hours': 'After hours',
};

/** Peak hour as "3 pm", a playful label and a 24-bar day chart. */
export const hours: SlideLayout = (c, t) => {
  const { stats: s, measure: m } = c;
  const pal = palette(c);
  const ops: DrawOp[] = chrome(c, 'Your busiest hour', t);

  const max = Math.max(0, ...s.hours);
  const peak = max > 0 ? s.hours.indexOf(max) : -1;

  if (peak >= 0) {
    const [h, ampm] = hour12(peak);
    const hero = heroWithUnit(c, h, null, ampm, 470, 420, pal.fg);
    ops.push(...reveal(hero.ops, phase(t, 0, 0.3), 48));
    const label = LABELS[personality(s).adjective] ?? 'Office hours';
    const fit = fitLine(m, label, HEAVY, WIDTH, 84, 40);
    ops.push(...reveal([text(X0, 930, fit.text, fit.size, HEAVY, pal.fg)], phase(t, 0.25, 0.55), 40));
  } else {
    ops.push(...reveal([text(X0, 760, '—', 300, HEAVY, pal.fg)], phase(t, 0, 0.3), 48));
    ops.push(...reveal([text(X0, 930, 'No hourly data yet', 56, HEAVY, pal.fg)], phase(t, 0.25, 0.55), 40));
  }
  ops.push(...rangeLine(c, fromLabel(s.since, s.detailFrom), 1000, t));

  const base = 1440;
  const hmax = 340;
  const gap = 8;
  const bw = (WIDTH - gap * 23) / 24;
  for (let i = 0; i < 24; i++) {
    const v = s.hours[i] ?? 0;
    const grow = phase(t, 0.12 + i * 0.012, 0.47 + i * 0.012);
    if (grow <= 0) continue;
    const h = Math.max(6, max > 0 ? (v / max) * hmax : 0) * grow;
    const fill = i === peak ? pal.accent : tint(pal.fg, 0.22);
    ops.push({ op: 'rect', x: X0 + i * (bw + gap), y: base - h, w: bw, h, fill });
  }
  const ticks: [number, string][] = [
    [0, '12a'],
    [6, '6a'],
    [12, '12p'],
    [18, '6p'],
  ];
  ops.push(
    ...reveal(
      ticks.map(([i, l]) => text(X0 + i * (bw + gap), base + 56, l, 34, LIGHT, pal.muted)),
      phase(t, 0.3, 0.6),
      0,
    ),
  );
  return ops;
};

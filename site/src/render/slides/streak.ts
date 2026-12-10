import type { DrawOp, SlideLayout } from '../ops.js';
import {
  chrome,
  commas,
  fitLine,
  HEAVY,
  heroWithUnit,
  LIGHT,
  monthDay,
  numberWithWord,
  palette,
  phase,
  plural,
  reveal,
  text,
  tint,
  WIDTH,
  X0,
  X1,
} from './kit.js';

/** Longest streak, a year strip of active weeks, active days and the busiest day. */
export const streak: SlideLayout = (c, t) => {
  const { stats: s, measure: m } = c;
  const pal = palette(c);
  const ops: DrawOp[] = chrome(c, 'Your longest streak', t);

  const count = Math.round(s.longestStreak * phase(t, 0.05, 0.55));
  const hero = heroWithUnit(
    c,
    commas(s.longestStreak),
    commas(count),
    plural(s.longestStreak, 'day', 'days'),
    490,
    400,
    pal.fg,
  );
  ops.push(...reveal(hero.ops, phase(t, 0, 0.15), 0));
  ops.push(...reveal([text(X0, hero.baseline + 110, 'in a row', 74, HEAVY, pal.fg)], phase(t, 0.15, 0.45), 40));

  // One bar per week of the year, height by activity tertile.
  if (s.weeks.length > 0) {
    const n = s.weeks.length;
    const gap = 4;
    const bw = (WIDTH - gap * (n - 1)) / n;
    const base = 1200;
    const hmax = 150;
    s.weeks.forEach((level, i) => {
      const grow = phase(t, 0.2 + (i / n) * 0.35, 0.45 + (i / n) * 0.35);
      if (grow <= 0) return;
      const h = (level > 0 ? (level / 3) * hmax : 8) * grow;
      const fill = level === 3 ? pal.accent : level > 0 ? tint(pal.fg, 0.4) : tint(pal.fg, 0.14);
      ops.push({ op: 'rect', x: X0 + i * (bw + gap), y: base - h, w: bw, h, fill });
    });
    const axis = phase(t, 0.3, 0.6);
    ops.push(
      ...reveal(
        [text(X0, base + 50, 'Jan', 30, LIGHT, pal.muted), text(X1, base + 50, 'Dec', 30, LIGHT, pal.muted, 'right')],
        axis,
        0,
      ),
    );
  }

  const days = Math.round(s.activeDays * phase(t, 0.35, 0.8));
  ops.push(
    ...reveal(
      numberWithWord(
        c,
        commas(s.activeDays),
        commas(days),
        plural(s.activeDays, 'active day', 'active days'),
        1400,
        pal.accent,
      ),
      phase(t, 0.35, 0.55),
      40,
    ),
  );
  const busiest = `Busiest: ${monthDay(s.busiestDay.date)} · ${commas(s.busiestDay.messages)} ${plural(s.busiestDay.messages, 'message', 'messages')}`;
  const fit = fitLine(m, busiest, LIGHT, WIDTH, 40, 28);
  ops.push(...reveal([text(X0, 1496, fit.text, fit.size, LIGHT, pal.muted)], phase(t, 0.5, 0.8), 0));
  return ops;
};

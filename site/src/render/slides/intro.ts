import type { DrawOp, SlideLayout } from '../ops.js';
import {
  CAP,
  chrome,
  fitBlock,
  fitSize,
  HEAVY,
  monthDay,
  palette,
  phase,
  reveal,
  settle,
  text,
  WIDTH,
  X0,
} from './kit.js';

/** "2026 with Claude Code", and the period covered. */
export const intro: SlideLayout = (c, t) => {
  const { stats: s, measure: m } = c;
  const pal = palette(c);
  const ops: DrawOp[] = chrome(c, 'This was your', t);

  const year = String(s.year);
  const ys = fitSize(m, year, HEAVY, WIDTH, 440);
  const tag = fitBlock(m, 'with Claude Code', HEAVY, WIDTH, 150, 2, 60);
  const lh = tag.size * 0.95;
  const range = s.since === `${s.year}-01-01` ? 'the whole year' : `since ${monthDay(s.since)}`;
  const rs = fitSize(m, range, HEAVY, WIDTH - 64, 72);
  const barH = Math.round(rs * 1.5);

  const groupH = CAP * ys + 40 + lh * tag.lines.length + 90 + barH;
  const yearY = settle(groupH, 480, 1500) + CAP * ys;
  ops.push(...reveal([text(X0, yearY, year, ys, HEAVY, pal.fg)], phase(t, 0.02, 0.35), 48));

  let y = yearY + 40;
  const lines: DrawOp[] = [];
  for (const line of tag.lines) {
    y += lh;
    lines.push(text(X0, y, line, tag.size, HEAVY, pal.fg));
  }
  ops.push(...reveal(lines, phase(t, 0.15, 0.5), 48));

  // A highlighter swipe, then the range on top of it.
  const rw = m(range, rs, HEAVY);
  const barY = y + 90;
  const swipe = phase(t, 0.35, 0.6);
  if (swipe > 0) ops.push({ op: 'rect', x: X0, y: barY, w: (rw + 64) * swipe, h: barH, fill: pal.accent });
  const baseline = barY + barH / 2 + (CAP * rs) / 2;
  ops.push(...reveal([text(X0 + 32, baseline, range, rs, HEAVY, pal.bg)], phase(t, 0.5, 0.7), 0));
  return ops;
};

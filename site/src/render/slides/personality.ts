import { personality as label } from '@shared/personality.js';
import type { DrawOp, SlideLayout } from '../ops.js';
import {
  CAP,
  chrome,
  fitLine,
  fitSize,
  HEAVY,
  hour12,
  LIGHT,
  palette,
  phase,
  reveal,
  settle,
  text,
  WIDTH,
  X0,
} from './kit.js';

/** "The Night-Shift Architect" on an accent panel, with the two facts behind it. */
export const personality: SlideLayout = (c, t) => {
  const { stats: s, measure: m } = c;
  const pal = palette(c);
  const ops: DrawOp[] = chrome(c, 'Your Claude Code personality', t);
  const { adjective, noun } = label(s);

  const pad = 48;
  const inner = WIDTH - pad * 2;
  const words = ['The', adjective, noun];
  const size = Math.min(...words.map((w) => fitSize(m, w, HEAVY, inner, 150)));
  const lh = size * 1.02;
  const panelH = Math.round(pad * 2 + CAP * size + lh * (words.length - 1) + 20);
  const max = Math.max(0, ...s.hours);
  const facts: string[] = [];
  if (max > 0) facts.push(`Peak hour: ${hour12(s.hours.indexOf(max)).join(' ')}`);
  if (s.tools[0]) facts.push(`Top tool: ${s.tools[0].name}`);
  const panelY = Math.round(settle(panelH + (facts.length > 0 ? 110 + 76 * (facts.length - 1) : 0), 490, 1500));
  const grow = phase(t, 0.02, 0.32);
  if (grow > 0) ops.push({ op: 'rect', x: X0, y: panelY, w: WIDTH, h: panelH * grow, fill: pal.accent });
  words.forEach((w, i) => {
    const y = panelY + pad + 10 + CAP * size + i * lh;
    ops.push(...reveal([text(X0 + pad, y, w, size, HEAVY, pal.bg)], phase(t, 0.2 + i * 0.1, 0.5 + i * 0.1), 30));
  });

  facts.forEach((f, i) => {
    const fit = fitLine(m, f, LIGHT, WIDTH, 44, 28);
    const y = panelY + panelH + 110 + i * 76;
    ops.push(...reveal([text(X0, y, fit.text, fit.size, LIGHT, pal.fg)], phase(t, 0.55 + i * 0.1, 0.8 + i * 0.1), 30));
  });
  return ops;
};

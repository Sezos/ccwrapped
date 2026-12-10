import type { DrawOp, SlideLayout } from '../ops.js';
import {
  CAP,
  cellsWidth,
  chrome,
  fitLine,
  fromLabel,
  HEAVY,
  LIGHT,
  numberOps,
  numberWithWord,
  palette,
  phase,
  rangeLine,
  reveal,
  settle,
  text,
  tint,
  WIDTH,
  X0,
  X1,
} from './kit.js';

/** Top model by share of replies, with a bar per model. */
export const models: SlideLayout = (c, t) => {
  const { stats: s, measure: m } = c;
  const pal = palette(c);
  const ops: DrawOp[] = chrome(c, 'Your go-to model', t);
  const top = s.models[0];
  if (!top) {
    ops.push(...reveal([text(X0, 700, 'No model data yet', 72, HEAVY, pal.fg)], phase(t, 0, 0.3), 40));
    return ops;
  }

  const name = fitLine(m, top.name, HEAVY, WIDTH, 210, 64);
  const list = s.models.length > 1 ? s.models.slice(0, 4) : [];
  const rowH = 130;
  const groupH = CAP * name.size + 170 + (list.length > 0 ? 150 + rowH * (list.length - 1) + 50 : 0);
  const nameY = settle(groupH, 480, 1440) + CAP * name.size;
  ops.push(...reveal([text(X0, nameY, name.text, name.size, HEAVY, pal.fg)], phase(t, 0, 0.3), 48));

  const shareY = nameY + 170;
  const share = Math.round(top.share * phase(t, 0.15, 0.6));
  const shareOps = numberWithWord(c, `${top.share}%`, `${share}%`, 'of replies', shareY, pal.accent);
  ops.push(...reveal(shareOps, phase(t, 0.15, 0.35), 40));

  if (list.length > 0) {
    let y = shareY + 150;
    list.forEach((model, i) => {
      const p = phase(t, 0.3 + i * 0.08, 0.6 + i * 0.08);
      // Right-anchored digit cells: the "%" stays put and digits don't jitter while counting.
      const pct = `${Math.round(model.share * p)}%`;
      const pctW = cellsWidth(m, '100%', 44, HEAVY);
      const label = fitLine(m, model.name, LIGHT, WIDTH - pctW - 24, 44, 28);
      const row: DrawOp[] = [
        text(X0, y, label.text, label.size, LIGHT, pal.fg),
        ...numberOps(m, pct, X1 - cellsWidth(m, pct, 44, HEAVY), y, 44, HEAVY, pal.fg),
        { op: 'rect', x: X0, y: y + 24, w: WIDTH, h: 26, fill: tint(pal.fg, 0.16) },
      ];
      const fillW = (WIDTH * Math.max(0, Math.min(100, model.share)) * p) / 100;
      if (fillW > 0) row.push({ op: 'rect', x: X0, y: y + 24, w: fillW, h: 26, fill: i === 0 ? pal.accent : pal.fg });
      ops.push(...reveal(row, phase(t, 0.25 + i * 0.08, 0.45 + i * 0.08), 30));
      y += rowH;
    });
  }
  ops.push(...rangeLine(c, fromLabel(s.since, s.detailFrom), 1500, t));
  return ops;
};

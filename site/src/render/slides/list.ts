import type { DrawOp, SlideCtx } from '../ops.js';
import { cellWidth, fitLine, HEAVY, LIGHT, palette, phase, reveal, text, X0, X1 } from './kit.js';

/** Spotify "top songs" style list: rank, name, and a small detail line. Up to five rows. */
export function rankedList(c: SlideCtx, rows: { name: string; detail: string }[], t: number): DrawOp[] {
  const m = c.measure;
  const pal = palette(c);
  const rankSize = 96;
  const rankW = cellWidth(m, rankSize, HEAVY) + 36;
  const nameX = X0 + rankW;
  const ops: DrawOp[] = [];
  rows.slice(0, 5).forEach((row, i) => {
    const y = 610 + i * 172;
    const name = fitLine(m, row.name, HEAVY, X1 - nameX, i === 0 ? 92 : 76, 40);
    const detail = fitLine(m, row.detail, LIGHT, X1 - nameX, 38, 26);
    const r: DrawOp[] = [
      text(X0, y, String(i + 1), rankSize, HEAVY, i === 0 ? pal.accent : pal.fg),
      text(nameX, y - 6, name.text, name.size, HEAVY, i === 0 ? pal.accent : pal.fg),
      text(nameX, y + 46, detail.text, detail.size, LIGHT, pal.muted),
    ];
    ops.push(...reveal(r, phase(t, 0.05 + i * 0.08, 0.35 + i * 0.08), 40));
  });
  return ops;
}

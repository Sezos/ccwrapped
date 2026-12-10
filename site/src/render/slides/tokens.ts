import type { DrawOp, SlideLayout } from '../ops.js';
import {
  CAP,
  chrome,
  commas,
  compact,
  fitBlock,
  fitNumber,
  fitSize,
  fromLabel,
  HEAVY,
  LIGHT,
  numberOps,
  palette,
  phase,
  plural,
  rangeLine,
  reveal,
  settle,
  text,
  WIDTH,
  X0,
} from './kit.js';

/** The seven Harry Potter books run to about 1,084,000 words, roughly 1.4M tokens. */
export const HARRY_POTTER_TOKENS = 1_400_000;

/** "≈ 18,000× the whole Harry Potter series", or a percentage below one series. */
export function comparison(tokens: number): string | null {
  if (!(tokens > 0)) return null;
  const ratio = tokens / HARRY_POTTER_TOKENS;
  if (ratio < 0.995) {
    const pct = ratio * 100;
    const shown = pct < 1 ? Math.max(0.1, Math.round(pct * 10) / 10) : Math.round(pct);
    return `≈ ${shown}% of the whole Harry Potter series`;
  }
  // Two significant figures from 100 up: "≈ 18,000×" reads better than "≈ 18,357×".
  const digits = Math.floor(Math.log10(ratio)) + 1;
  const step = digits > 2 ? 10 ** (digits - 2) : 1;
  return `≈ ${commas(Math.round(ratio / step) * step)}× the whole Harry Potter series`;
}

/** Total tokens (cache reads included) in a compact form, with a comparison line. */
export const tokens: SlideLayout = (c, t) => {
  const { stats: s, measure: m } = c;
  const pal = palette(c);
  const ops: DrawOp[] = chrome(c, 'Together you went through', t);

  const total = compact(s.tokens);
  const hs = fitNumber(m, total.text, HEAVY, WIDTH, 380);
  const word = plural(s.tokens, 'token', 'tokens');
  const ws = fitSize(m, word, HEAVY, WIDTH, 150);
  const line = comparison(s.tokens);
  const block = line === null ? null : fitBlock(m, line, HEAVY, WIDTH, 72, 3, 36);
  const lh = block ? block.size * 1.12 : 0;
  const blockH = block ? 150 + CAP * block.size + lh * (block.lines.length - 1) : 0;
  const heroY = settle(CAP * hs + 48 + CAP * ws + 80 + blockH, 480, 1440) + CAP * hs;
  ops.push(
    ...reveal(numberOps(m, total.format(phase(t, 0.05, 0.6)), X0, heroY, hs, HEAVY, pal.fg), phase(t, 0, 0.15), 0),
  );

  const wordY = heroY + 48 + CAP * ws;
  ops.push(...reveal([text(X0, wordY, word, ws, HEAVY, pal.fg)], phase(t, 0.12, 0.42), 40));
  ops.push(...reveal([text(X0, wordY + 80, 'cache reads included', 40, LIGHT, pal.muted)], phase(t, 0.2, 0.5), 40));

  if (block) {
    const y0 = wordY + 80 + 150 + CAP * block.size;
    const lines = block.lines.map((l, i) => text(X0, y0 + i * lh, l, block.size, HEAVY, pal.accent));
    ops.push(...reveal(lines, phase(t, 0.45, 0.75), 40));
  }
  ops.push(...rangeLine(c, fromLabel(s.since, s.tokensFrom), 1500, t));
  return ops;
};

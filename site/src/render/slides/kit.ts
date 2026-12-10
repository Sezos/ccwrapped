// Shared building blocks for slide layouts: safe zone, colours, formatting,
// fitting, fixed-width digit cells and entrance motion. Everything here is pure.
import { type DrawOp, H, type Measure, type SlideCtx, W } from '../ops.js';
import { THEMES } from '../theme.js';

// Instagram story safe zone (spec §5): text stays inside these bounds.
export const X0 = 60;
export const X1 = 1020;
export const WIDTH = X1 - X0;
export const TOP = 250;
export const BOT = 1580;

/** Weight for numbers and headlines. */
export const HEAVY = 900;
/** Weight for small lines. */
export const LIGHT = 600;

/** Science Gothic cap height as a fraction of the font size. */
export const CAP = 0.7;

export type TextOp = Extract<DrawOp, { op: 'text' }>;

export interface Palette {
  bg: string;
  fg: string;
  accent: string;
  muted: string;
}

export function palette(c: SlideCtx): Palette {
  const th = THEMES[c.theme];
  const n = th.bg.length;
  return { bg: th.bg[((c.index % n) + n) % n], fg: th.fg, accent: th.accent, muted: th.muted };
}

/** `#rrggbb` plus an alpha channel, for translucent rects. A `#rrggbbaa` input has its alpha multiplied. */
export function tint(hex: string, alpha: number): string {
  const base = hex.length === 9 ? Number.parseInt(hex.slice(7), 16) / 255 : 1;
  const a = Math.round(clamp01(base * alpha) * 255);
  return `${hex.slice(0, 7)}${a.toString(16).padStart(2, '0').toUpperCase()}`;
}

// ---- motion -------------------------------------------------------------

export function clamp01(x: number): number {
  return x <= 0 ? 0 : Math.min(x, 1);
}

/** Eased progress of a phase that runs from `start` to `end` (both in slide t). */
export function phase(t: number, start: number, end: number): number {
  const x = clamp01((t - start) / (end - start));
  return 1 - (1 - x) ** 3;
}

/** Fades ops in and lifts them into place from `rise` px below. */
export function reveal(ops: DrawOp[], p: number, rise = 36): DrawOp[] {
  if (p >= 1) return ops;
  const dy = rise * (1 - p);
  return ops.map((o) => {
    if (o.op === 'rect') return { ...o, y: o.y + dy, fill: tint(o.fill, p) };
    const alpha = (o.alpha ?? 1) * p;
    return { ...o, y: o.y + dy, alpha };
  });
}

// ---- formatting ----------------------------------------------------------

/** 186336 → "186,336". Integers only; no locale lookup. */
export function commas(n: number): string {
  const neg = n < 0;
  const s = String(Math.round(Math.abs(n)));
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ',';
    out += s[i];
  }
  return neg ? `-${out}` : out;
}

const UNITS: [number, string][] = [
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
];

/**
 * Compact number, e.g. 25_700_000_000 → "25.7B". `format(p)` renders p × the value in the
 * same unit and precision, so a count-up never gets wider than the final text.
 */
export function compact(n: number): { text: string; format: (p: number) => string } {
  for (let i = 0; i < UNITS.length; i++) {
    const [div, unit] = UNITS[i];
    if (n < div) continue;
    const v = n / div;
    const decimals = v < 100 ? 1 : 0;
    // 999,960 would read "1000K": carry into the next unit up.
    if (i > 0 && Number(v.toFixed(decimals)) >= 1000) return finish(n / UNITS[i - 1][0], 1, UNITS[i - 1][1]);
    return finish(v, decimals, unit);
  }
  return { text: commas(n), format: (p) => commas(n * clamp01(p)) };
}

function finish(v: number, decimals: number, unit: string): { text: string; format: (p: number) => string } {
  // "3.0K" reads as "3K"; then the count-up drops decimals too, so it is never wider than the final text.
  const d = decimals > 0 && v.toFixed(decimals).endsWith('.0') ? 0 : decimals;
  const show = (x: number) => `${d > 0 ? x.toFixed(d) : commas(x)}${unit}`;
  return { text: show(v), format: (p: number) => show(v * clamp01(p)) };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-10-15" → "Oct 15". */
export function monthDay(key: string): string {
  const m = Number(key.slice(5, 7));
  const d = Number(key.slice(8, 10));
  return `${MONTHS[m - 1] ?? '???'} ${d}`;
}

/** "from Oct 15" when a metric starts after the period does, else null. */
export function fromLabel(since: string, start: string | null): string | null {
  return start !== null && start > since ? `from ${monthDay(start)}` : null;
}

export function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

/** 0..23 → ["3", "pm"]. */
export function hour12(h: number): [string, string] {
  return [String(h % 12 === 0 ? 12 : h % 12), h < 12 ? 'am' : 'pm'];
}

// ---- text ------------------------------------------------------------------

export function text(
  x: number,
  y: number,
  str: string,
  size: number,
  weight: number,
  fill: string,
  align: TextOp['align'] = 'left',
): TextOp {
  return { op: 'text', x, y, text: str, size, weight, fill, align };
}

/**
 * Largest integer size ≤ maxSize at which `widthAt(size)` ≤ maxW. Assumes width
 * grows with size; checks the real width, so hinting or rounding can't overflow.
 */
export function fitScale(widthAt: (size: number) => number, maxW: number, maxSize: number): number {
  const w = widthAt(maxSize);
  if (w <= maxW) return maxSize;
  let s = Math.max(1, Math.floor((maxSize * maxW) / w));
  while (s > 1 && widthAt(s) > maxW) s--;
  return s;
}

export function fitSize(m: Measure, str: string, weight: number, maxW: number, maxSize: number): number {
  return fitScale((s) => m(str, s, weight), maxW, maxSize);
}

/** One line that fits maxW: shrinks to minSize, then truncates with "…". */
export function fitLine(
  m: Measure,
  str: string,
  weight: number,
  maxW: number,
  maxSize: number,
  minSize: number,
): { text: string; size: number } {
  const size = fitSize(m, str, weight, maxW, maxSize);
  if (size >= minSize) return { text: str, size };
  const chars = [...str];
  while (chars.length > 1 && m(`${chars.join('').trimEnd()}…`, minSize, weight) > maxW) chars.pop();
  return { text: `${chars.join('').trimEnd()}…`, size: minSize };
}

/** Greedy word wrap at a given size. A single over-long word keeps its own line. */
export function wrap(m: Measure, str: string, size: number, weight: number, maxW: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of str.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && m(next, size, weight) > maxW) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Wraps into at most maxLines lines that each fit, shrinking from maxSize. */
export function fitBlock(
  m: Measure,
  str: string,
  weight: number,
  maxW: number,
  maxSize: number,
  maxLines: number,
  minSize: number,
): { lines: string[]; size: number } {
  for (let s = maxSize; s >= minSize; s -= 2) {
    const lines = wrap(m, str, s, weight, maxW);
    if (lines.length <= maxLines && lines.every((l) => m(l, s, weight) <= maxW)) return { lines, size: s };
  }
  const lines = wrap(m, str, minSize, weight, maxW).slice(0, maxLines);
  return { lines: lines.map((l) => fitLine(m, l, weight, maxW, minSize, minSize).text), size: minSize };
}

// ---- numbers in fixed-width digit cells -------------------------------------

const DIGITS = '0123456789';
const isDigit = (ch: string) => ch >= '0' && ch <= '9';

/** Width of one digit cell: the widest digit. */
export function cellWidth(m: Measure, size: number, weight: number): number {
  let w = 0;
  for (const d of DIGITS) w = Math.max(w, m(d, size, weight));
  return w;
}

/** Width of `str` with every digit in a fixed cell and other characters at their own width. */
export function cellsWidth(m: Measure, str: string, size: number, weight: number): number {
  const cell = cellWidth(m, size, weight);
  let w = 0;
  for (const ch of str) w += isDigit(ch) ? cell : m(ch, size, weight);
  return w;
}

export function fitNumber(m: Measure, str: string, weight: number, maxW: number, maxSize: number): number {
  return fitScale((s) => cellsWidth(m, str, s, weight), maxW, maxSize);
}

/**
 * A number drawn one character per op, digits centred in fixed cells, so a count-up
 * doesn't jitter. The first op is an invisible (alpha 0) copy of the whole string:
 * it paints nothing but lets tests and tools read the number back.
 */
export function numberOps(
  m: Measure,
  str: string,
  x: number,
  y: number,
  size: number,
  weight: number,
  fill: string,
): TextOp[] {
  const cell = cellWidth(m, size, weight);
  const ops: TextOp[] = [{ ...text(x, y, str, size, weight, fill), alpha: 0 }];
  let cx = x;
  for (const ch of str) {
    if (isDigit(ch)) {
      ops.push(text(cx + cell / 2, y, ch, size, weight, fill, 'center'));
      cx += cell;
    } else {
      ops.push(text(cx, y, ch, size, weight, fill));
      cx += m(ch, size, weight);
    }
  }
  return ops;
}

/** Top y for a block of height h inside [top, bottom], sitting a little above centre. */
export function settle(h: number, top: number, bottom: number): number {
  return top + Math.max(0, bottom - top - h) * 0.4;
}

// ---- slide chrome ------------------------------------------------------------

export function background(c: SlideCtx): DrawOp {
  return { op: 'rect', x: 0, y: 0, w: W, h: H, fill: palette(c).bg };
}

export const WORDMARK_Y = 300;
export const KICKER_Y = 420;

/** Background, the "ccwrapped" wordmark and the slide's kicker line. */
export function chrome(c: SlideCtx, kicker: string | null, t: number): DrawOp[] {
  const pal = palette(c);
  const ops: DrawOp[] = [background(c), text(X0, WORDMARK_Y, 'ccwrapped', 34, LIGHT, pal.muted)];
  if (kicker !== null) {
    const k = fitLine(c.measure, kicker, LIGHT, WIDTH, 46, 30);
    ops.push(...reveal([text(X0, KICKER_Y, k.text, k.size, LIGHT, pal.fg)], phase(t, 0, 0.25), 20));
  }
  return ops;
}

/** The small "from Oct 15" range line, faded in late. Bottom of the safe zone, so it doesn't rise. */
export function rangeLine(c: SlideCtx, label: string | null, y: number, t: number): DrawOp[] {
  if (label === null) return [];
  return reveal([text(X0, y, label, 40, LIGHT, palette(c).muted)], phase(t, 0.45, 0.75), 0);
}

// ---- composite stats ----------------------------------------------------------

/**
 * An accent number with a word beside it ("303 sessions"), sharing one baseline.
 * Used for the secondary stat on several slides.
 */
export function numberWithWord(
  c: SlideCtx,
  final: string,
  shown: string,
  word: string,
  y: number,
  fill: string,
): DrawOp[] {
  const m = c.measure;
  const gap = 24;
  const ws = fitSize(m, word, HEAVY, WIDTH / 2, 56);
  const ww = m(word, ws, HEAVY);
  const ns = fitNumber(m, final, HEAVY, WIDTH - gap - ww, 120);
  // The word follows the number as it counts up; cells keep it still between digit-count changes.
  const nw = cellsWidth(m, shown, ns, HEAVY);
  return [...numberOps(m, shown, X0, y, ns, HEAVY, fill), text(X0 + nw + gap, y, word, ws, HEAVY, fill)];
}

/**
 * Big number with a smaller unit on the same baseline ("24 days", "3 pm"). `shown` is the
 * count-up value, drawn in digit cells; pass `shown === null` for a static number, which is
 * drawn as plain text so a lone digit sits flush with the margin.
 */
export function heroWithUnit(
  c: SlideCtx,
  final: string,
  shown: string | null,
  unit: string,
  y0: number,
  maxSize: number,
  fill: string,
): { ops: DrawOp[]; baseline: number; size: number } {
  const m = c.measure;
  const ratio = 0.48;
  const gapRatio = 0.08;
  const numW = (s: number) => (shown === null ? m(final, s, HEAVY) : cellsWidth(m, final, s, HEAVY));
  const widthAt = (s: number) => numW(s) + gapRatio * s + m(unit, Math.round(s * ratio), HEAVY);
  const shownW = (s: number) => (shown === null ? numW(s) : cellsWidth(m, shown, s, HEAVY));
  const size = fitScale(widthAt, WIDTH, maxSize);
  const baseline = y0 + CAP * size;
  const us = Math.round(size * ratio);
  const num =
    shown === null
      ? [text(X0, baseline, final, size, HEAVY, fill)]
      : numberOps(m, shown, X0, baseline, size, HEAVY, fill);
  return {
    ops: [...num, text(X0 + shownW(size) + gapRatio * size, baseline, unit, us, HEAVY, fill)],
    baseline,
    size,
  };
}

// Slides are plain lists of draw operations. A layout is a pure function of
// (stats, theme, slide index, t), so the live player and the MP4 export paint
// the very same frames.
import type { WrappedStats } from '@shared/types.js';
import { FONT_FAMILY, type ThemeName } from './theme.js';

export const W = 1080;
export const H = 1920;

export type DrawOp =
  | { op: 'rect'; x: number; y: number; w: number; h: number; fill: string; radius?: number }
  | {
      op: 'text';
      /** Anchor x; `align` says which edge (or the centre) sits here. */
      x: number;
      /** Alphabetic baseline. */
      y: number;
      text: string;
      size: number;
      weight: number;
      fill: string;
      align: 'left' | 'center' | 'right';
      alpha?: number;
    };

/** Width in px of `text` at `size` px and `weight`, in the slide font. */
export type Measure = (text: string, size: number, weight: number) => number;

export interface SlideCtx {
  stats: WrappedStats;
  theme: ThemeName;
  /** Position in the plan; picks the background colour. */
  index: number;
  hideProjects: boolean;
  measure: Measure;
}

export type SlideLayout = (c: SlideCtx, t: number /* 0..1 within slide */) => DrawOp[];

/** CSS font shorthand for a text op. Falls back per glyph (emoji) to the system fonts. */
export function fontOf(size: number, weight: number): string {
  return `${weight} ${size}px ${FONT_FAMILY}, sans-serif`;
}

/** A Measure backed by a canvas context. Call after `loadFont()` resolves. */
export function canvasMeasure(ctx: CanvasRenderingContext2D): Measure {
  const cache = new Map<string, number>();
  return (text, size, weight) => {
    const key = `${weight}|${size}|${text}`;
    let w = cache.get(key);
    if (w === undefined) {
      ctx.font = fontOf(size, weight);
      w = ctx.measureText(text).width;
      cache.set(key, w);
    }
    return w;
  };
}

/** Draws ops in order onto a 1080×1920 context. */
export function paint(ctx: CanvasRenderingContext2D, ops: DrawOp[]): void {
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  for (const o of ops) {
    if (o.op === 'rect') {
      ctx.fillStyle = o.fill;
      if (o.radius) {
        ctx.beginPath();
        ctx.roundRect(o.x, o.y, o.w, o.h, o.radius);
        ctx.fill();
      } else {
        ctx.fillRect(o.x, o.y, o.w, o.h);
      }
      continue;
    }
    const alpha = o.alpha ?? 1;
    if (alpha <= 0) continue;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = o.fill;
    ctx.font = fontOf(o.size, o.weight);
    ctx.textAlign = o.align;
    ctx.fillText(o.text, o.x, o.y);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

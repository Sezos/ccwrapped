// The export's own 1080×1920 canvas, drawn through the same layouts and paint path
// as the player. It never touches the DOM player, so no progress bar or controls
// can end up in a frame.
import { planSlides } from '@shared/slides.js';
import type { WrappedStats } from '@shared/types.js';
import { canvasMeasure, H, paint, type SlideCtx, W } from '../render/ops.js';
import { LAYOUTS } from '../render/slides/index.js';
import type { ThemeName } from '../render/theme.js';
import { timeline } from '../render/timeline.js';

export interface ExportOptions {
  theme: ThemeName;
  hideProjects: boolean;
}

export interface Scene {
  canvas: HTMLCanvasElement;
  /** Clip length in seconds. */
  total: number;
  /** Paints the story at timeline second `sec`. */
  drawAt(sec: number): void;
  /** Paints the slide at plan position `index`, at progress `t` (0..1). */
  drawSlide(index: number, t: number): void;
  lastIndex: number;
}

/** Call after `loadFont()` has resolved (the player already waited for it). */
export function createScene(stats: WrappedStats, opts: ExportOptions): Scene {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('no 2d canvas');
  const ids = planSlides(stats, { hideProjects: opts.hideProjects });
  const tl = timeline(ids);
  const measure = canvasMeasure(ctx);

  function drawSlide(index: number, t: number): void {
    if (!ctx) return;
    const c: SlideCtx = { stats, theme: opts.theme, index, hideProjects: opts.hideProjects, measure };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    paint(ctx, LAYOUTS[ids[index]](c, t));
  }

  return {
    canvas,
    total: tl.total,
    lastIndex: ids.length - 1,
    drawSlide,
    drawAt(sec) {
      const { index, t } = tl.at(sec);
      drawSlide(index, t);
    },
  };
}

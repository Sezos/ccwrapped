import { planSlides, type SlideId } from '@shared/slides.js';
import type { WrappedStats } from '@shared/types.js';
import { navTarget, nextTheme, readTheme, resolveIndex, saveTheme } from './controls.js';
import { canvasMeasure, paint, type SlideCtx, W } from './render/ops.js';
import { LAYOUTS } from './render/slides/index.js';
import { loadFont, THEMES, type ThemeName } from './render/theme.js';
import { SLIDE_SECONDS } from './render/timeline.js';

const HOLD_MS = 250;
/** Per-slide hold when the visitor prefers reduced motion (each slide shows its final state). */
const REDUCED_SECONDS = 5;

/**
 * Task 13 integration point: replace this body with the video export.
 * `ui.toast` shows a short message over the player.
 */
export function requestSave(ui: { toast(msg: string): void }): void {
  ui.toast('Coming soon');
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function startPlayer(root: HTMLElement, stats: WrappedStats): void {
  void run(root, stats);
}

async function run(root: HTMLElement, stats: WrappedStats): Promise<void> {
  try {
    await loadFont();
  } catch (err) {
    console.warn('ccwrapped: font failed to load, using the fallback font', err);
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasProjects = stats.projects.length > 0;
  let hideProjects = hasProjects;
  let theme: ThemeName = readTheme(storage());
  let ids: SlideId[] = planSlides(stats, { hideProjects });
  let index = 0;
  let elapsed = 0;
  let held = false;
  let spaced = false;
  let shownKey = '';

  // --- DOM ---
  const player = el('div', 'player');
  const stage = el('div', 'stage');
  const canvas = el('canvas', 'canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Your year with Claude Code, as a story');
  const bar = el('div', 'bar');
  const tools = el('div', 'tools');
  const themeBtn = el('button', 'btn', '');
  themeBtn.type = 'button';
  tools.append(themeBtn);
  let hideBox: HTMLInputElement | undefined;
  if (hasProjects) {
    const label = el('label', 'btn toggle');
    hideBox = document.createElement('input');
    hideBox.type = 'checkbox';
    hideBox.checked = hideProjects;
    label.append(hideBox, el('span', '', 'Hide project names'));
    tools.append(label);
  }
  const end = el('div', 'end');
  const saveBtn = el('button', 'btn primary', 'Save video');
  saveBtn.type = 'button';
  const replayBtn = el('button', 'btn', 'Replay');
  replayBtn.type = 'button';
  end.append(saveBtn, replayBtn);
  const toast = el('div', 'toast');
  toast.setAttribute('role', 'status');
  stage.append(canvas, bar, tools, end, toast);
  player.append(stage);
  root.replaceChildren(player);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    root.replaceChildren(el('p', 'notice', 'This browser cannot draw the story (no canvas support).'));
    return;
  }
  const measure = canvasMeasure(ctx);

  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const ui = {
    toast(msg: string) {
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
    },
  };

  const duration = (): number => (reduced ? REDUCED_SECONDS : SLIDE_SECONDS[ids[index]]);
  const lastIndex = (): number => ids.length - 1;

  // --- layout / scaling ---
  function resize(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.floor(Math.min(vw, (vh * 9) / 16));
    const h = Math.floor((w * 16) / 9);
    const dpr = window.devicePixelRatio || 1;
    stage.style.width = `${w}px`;
    stage.style.height = `${h}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    draw();
  }

  // --- chrome ---
  function buildBar(): void {
    bar.replaceChildren(
      ...ids.map(() => {
        const seg = el('div', 'seg');
        seg.append(el('i', 'fill'));
        return seg;
      }),
    );
  }

  function syncChrome(): void {
    const th = THEMES[theme];
    const bg = th.bg[index % th.bg.length];
    const key = `${theme}|${bg}|${index === lastIndex()}`;
    if (key === shownKey) return;
    shownKey = key;
    player.style.setProperty('--fg', th.fg);
    player.style.setProperty('--bg', bg);
    player.style.setProperty('--accent', th.accent);
    themeBtn.textContent = `Theme: ${theme}`;
    end.classList.toggle('show', index === lastIndex());
  }

  function updateBar(t: number): void {
    const fills = bar.querySelectorAll<HTMLElement>('.fill');
    fills.forEach((f, i) => {
      f.style.transform = `scaleX(${i < index ? 1 : i === index ? t : 0})`;
    });
  }

  function draw(): void {
    if (!ctx) return;
    const dur = duration();
    const t = reduced ? 1 : Math.min(1, elapsed / dur);
    const c: SlideCtx = { stats, theme, index, hideProjects, measure };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const s = canvas.width / W;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    paint(ctx, LAYOUTS[ids[index]](c, t));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    syncChrome();
    updateBar(t);
  }

  // --- navigation ---
  function go(i: number): void {
    index = Math.max(0, Math.min(lastIndex(), i));
    elapsed = 0;
    draw();
  }
  function next(): void {
    if (index < lastIndex()) go(index + 1);
    else {
      elapsed = duration();
      draw();
    }
  }
  function back(): void {
    // Past the first moments of a slide, back restarts it; otherwise it goes to the previous one.
    if (elapsed > 1 && !reduced) go(index);
    else go(index - 1);
  }
  function replay(): void {
    go(0);
  }

  function replan(): void {
    const old = ids;
    ids = planSlides(stats, { hideProjects });
    const at = resolveIndex(old, index, ids);
    const same = ids[at] === old[index];
    index = at;
    if (!same) elapsed = 0;
    buildBar();
    shownKey = '';
    draw();
  }

  // --- input ---
  let downTimer: ReturnType<typeof setTimeout> | undefined;
  let wasHold = false;
  stage.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('.tools, .end')) return;
    wasHold = false;
    downTimer = setTimeout(() => {
      wasHold = true;
      held = true;
    }, HOLD_MS);
  });
  const release = (): void => {
    clearTimeout(downTimer);
    held = false;
  };
  stage.addEventListener('pointerup', (e) => {
    if ((e.target as HTMLElement).closest('.tools, .end')) return;
    const wasHeld = wasHold;
    release();
    if (wasHeld) return;
    const r = stage.getBoundingClientRect();
    if (navTarget(e.clientX - r.left, r.width) === 'back') back();
    else next();
  });
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('pointerleave', release);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLElement && e.target.closest('button, input')) {
      if (e.key === ' ') return; // let the focused control handle it
    }
    if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') back();
    else if (e.key === ' ') {
      e.preventDefault();
      spaced = !spaced;
    }
  });

  // After a mouse/touch click, give focus back so Space pauses instead of re-pressing the control.
  tools.addEventListener('click', (e) => {
    if (e.detail > 0) (document.activeElement as HTMLElement | null)?.blur();
  });
  end.addEventListener('click', (e) => {
    if (e.detail > 0) (document.activeElement as HTMLElement | null)?.blur();
  });
  themeBtn.addEventListener('click', () => {
    theme = nextTheme(theme);
    saveTheme(storage(), theme);
    draw();
  });
  hideBox?.addEventListener('change', () => {
    hideProjects = hideBox?.checked ?? hideProjects;
    replan();
  });
  saveBtn.addEventListener('click', () => requestSave(ui));
  replayBtn.addEventListener('click', replay);
  window.addEventListener('resize', resize);

  // --- clock ---
  let last = performance.now();
  function frame(now: number): void {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!held && !spaced && !document.hidden) {
      if (index < lastIndex()) {
        elapsed += dt;
        if (elapsed >= duration()) next();
        else if (!reduced) draw();
      } else if (!reduced && elapsed < duration()) {
        elapsed = Math.min(duration(), elapsed + dt);
        draw();
      }
    }
    requestAnimationFrame(frame);
  }

  buildBar();
  resize();
  requestAnimationFrame(frame);
}

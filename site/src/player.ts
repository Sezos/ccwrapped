import { planSlides, type SlideId } from '@shared/slides.js';
import type { WrappedStats } from '@shared/types.js';
import { guardedFrame, navTarget, nextTheme, readTheme, resolveIndex, saveTheme } from './controls.js';
import { deliver, renderVideo, willShare } from './export/index.js';
import { showLanding } from './landing.js';
import { canvasMeasure, paint, type SlideCtx, W } from './render/ops.js';
import { LAYOUTS } from './render/slides/index.js';
import { readyFont, THEMES, type ThemeName } from './render/theme.js';
import { SLIDE_SECONDS } from './render/timeline.js';

const HOLD_MS = 250;
/** Per-slide hold when the visitor prefers reduced motion (each slide shows its final state). */
const REDUCED_SECONDS = 5;

export interface SaveUi {
  toast(msg: string): void;
  /** The story as set up right now; the export renders exactly this. */
  settings(): { stats: WrappedStats; theme: ThemeName; hideProjects: boolean };
  /** Shows export progress (0..1), or hides the bar with null. */
  progress(p: number | null): void;
  /** The save button's label, and whether it takes taps. */
  button(label: string, enabled: boolean): void;
  /** Locks the theme and project toggles while a file is being made. */
  lock(on: boolean): void;
}

type SaveState = { kind: 'idle' } | { kind: 'busy' } | { kind: 'ready'; file: File; label: string };

/**
 * The save button's two-tap flow. The first tap renders the file (seconds of work,
 * so the tap's user activation is gone by the end); the button then turns into
 * "Share video" and the second tap opens the share sheet inside a fresh gesture,
 * which iOS Safari requires for `navigator.share`.
 */
export function createSaver(ui: SaveUi): { tap(): void; reset(): void } {
  let state: SaveState = { kind: 'idle' };

  function idle(): void {
    state = { kind: 'idle' };
    ui.progress(null);
    ui.lock(false);
    ui.button('Save video', true);
  }

  async function make(): Promise<void> {
    state = { kind: 'busy' };
    ui.lock(true);
    ui.progress(0);
    ui.button('Saving… 0%', false);
    const { stats, theme, hideProjects } = ui.settings();
    let shown = -1;
    let fellBack = false;
    try {
      const file = await renderVideo(stats, {
        theme,
        hideProjects,
        onProgress(p) {
          ui.progress(p);
          const pct = Math.floor(p * 100);
          if (pct !== shown && !fellBack) ui.button(`Saving… ${pct}%`, false);
          shown = pct;
        },
        onFallback() {
          fellBack = true;
          ui.progress(0);
          ui.button('Trying another way…', false);
        },
      });
      ui.progress(null);
      ui.lock(false);
      const image = file.type.startsWith('image/');
      const noun = image ? 'image' : 'video';
      const label = willShare(file) ? `Share ${noun}` : `Download ${noun}`;
      state = { kind: 'ready', file, label };
      ui.button(label, true);
      if (image) ui.toast("Couldn't make a video here, so here's the summary card");
    } catch (err) {
      console.error('ccwrapped: export failed', err);
      idle();
      ui.toast("Couldn't make the video. Tap Save to try again.");
    }
  }

  let refused = false;
  async function hand(file: File, label: string): Promise<void> {
    try {
      const how = await deliver(file);
      if (how === 'downloaded') ui.toast(refused ? "Sharing didn't work here, so it downloaded instead" : 'Downloaded');
      // The browser refused the share (activation expired); the file is still ready for another tap.
      else if (how === 'retry') ui.toast(`Tap ${label} again`);
      refused = how === 'retry';
    } catch (err) {
      console.error('ccwrapped: delivery failed', err);
      ui.toast("Couldn't save the file. Try again.");
    }
  }

  return {
    tap() {
      if (state.kind === 'idle') void make();
      else if (state.kind === 'ready') void hand(state.file, state.label);
    },
    /** Theme or project names changed: a finished file no longer matches the story. */
    reset() {
      if (state.kind === 'ready') idle();
    },
  };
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

/** Starts the story. If setting it up throws, the visitor gets a note instead of a blank page. */
export function startPlayer(root: HTMLElement, stats: WrappedStats): void {
  run(root, stats).catch((err: unknown) => {
    console.error('ccwrapped: the story failed to start', err);
    showLanding(root, 'failed');
  });
}

async function run(root: HTMLElement, stats: WrappedStats): Promise<void> {
  // Never block on the font for long: past the timeout the story draws in the fallback font.
  const font = await readyFont();
  if (font !== 'loaded') console.warn(`ccwrapped: slide font ${font}, using the fallback font`);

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
  const saving = el('div', 'saving');
  saving.append(el('i', 'fill'));
  stage.append(canvas, bar, tools, end, saving, toast);
  player.append(stage);
  root.replaceChildren(player);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    root.replaceChildren(el('p', 'notice', 'This browser cannot draw the story (no canvas support).'));
    return;
  }
  const measure = canvasMeasure(ctx);

  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const savingFill = saving.querySelector<HTMLElement>('.fill');
  const saver = createSaver({
    toast(msg) {
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
    },
    settings: () => ({ stats, theme, hideProjects }),
    progress(p) {
      saving.classList.toggle('show', p !== null);
      if (savingFill) savingFill.style.transform = `scaleX(${p ?? 0})`;
    },
    button(label, enabled) {
      saveBtn.textContent = label;
      saveBtn.disabled = !enabled;
    },
    lock(on) {
      themeBtn.disabled = on;
      if (hideBox) hideBox.disabled = on;
    },
  });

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
    saver.reset();
    draw();
  });
  hideBox?.addEventListener('change', () => {
    hideProjects = hideBox?.checked ?? hideProjects;
    saver.reset();
    replan();
  });
  saveBtn.addEventListener('click', () => saver.tap());
  replayBtn.addEventListener('click', replay);
  window.addEventListener('resize', resize);

  // --- clock ---
  let last = performance.now();
  const frame = guardedFrame(
    (cb) => requestAnimationFrame(cb),
    (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (held || spaced || document.hidden) return;
      if (index < lastIndex()) {
        elapsed += dt;
        if (elapsed >= duration()) next();
        else if (!reduced) draw();
      } else if (!reduced && elapsed < duration()) {
        elapsed = Math.min(duration(), elapsed + dt);
        draw();
      }
    },
    (err) => console.error('ccwrapped: a frame failed to draw', err),
  );

  buildBar();
  resize();
  requestAnimationFrame(frame);
}

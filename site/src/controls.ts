// Pure helpers for the player's controls. No DOM, so they are unit-tested.
import type { SlideId } from '@shared/slides.js';
import { THEMES, type ThemeName } from './render/theme.js';

export const THEME_KEY = 'ccwrapped.theme';
const ORDER = Object.keys(THEMES) as ThemeName[];

/** Left third of the frame goes back; everything else goes forward. */
export function navTarget(x: number, width: number): 'back' | 'next' {
  return x < width / 3 ? 'back' : 'next';
}

export function nextTheme(t: ThemeName): ThemeName {
  return ORDER[(ORDER.indexOf(t) + 1) % ORDER.length];
}

interface ReadStore {
  getItem(k: string): string | null;
}
interface WriteStore {
  setItem(k: string, v: string): void;
}

export function readTheme(store: ReadStore | undefined): ThemeName {
  try {
    const v = store?.getItem(THEME_KEY);
    if (v && (ORDER as string[]).includes(v)) return v as ThemeName;
  } catch {
    // storage blocked: fall through
  }
  return 'highlighter';
}

export function saveTheme(store: WriteStore | undefined, t: ThemeName): void {
  try {
    store?.setItem(THEME_KEY, t);
  } catch {
    // storage blocked: the choice just won't persist
  }
}

/** After the plan changes: same slide id if it survives, else the next surviving one, else the last. */
export function resolveIndex(oldIds: SlideId[], oldIndex: number, newIds: SlideId[]): number {
  for (let i = oldIndex; i < oldIds.length; i++) {
    const at = newIds.indexOf(oldIds[i]);
    if (at >= 0) return at;
  }
  return newIds.length - 1;
}

/**
 * A requestAnimationFrame callback that can't kill its own loop: it schedules the next frame
 * first, then runs `step`, and reports only the first error so a throw every frame stays quiet.
 */
export function guardedFrame(
  schedule: (cb: (now: number) => void) => unknown,
  step: (now: number) => void,
  onError: (err: unknown) => void,
): (now: number) => void {
  let reported = false;
  const frame = (now: number): void => {
    schedule(frame);
    try {
      step(now);
    } catch (err) {
      if (!reported) onError(err);
      reported = true;
    }
  };
  return frame;
}

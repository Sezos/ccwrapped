// Export orchestration: try the best path, fall through on failure. No browser
// APIs here (the paths are injected), so the fallback chain tests in Node.
import { type ExportPath, pickExportPath } from './pick.js';

/** A WebCodecs encode that reports no progress for this long counts as stalled. */
export const STALL_MS = 10_000;

export class StallError extends Error {
  constructor() {
    super(`the encoder made no progress for ${STALL_MS / 1000} s`);
    this.name = 'StallError';
  }
}

export interface ExportSteps<T> {
  webcodecsAvc: boolean;
  /** The MediaRecorder type to use, or undefined when the browser can't record the canvas. */
  recorderType: string | undefined;
  /** Must stop work (and release the encoder) when `signal` aborts. */
  webcodecs(onProgress: (p: number) => void, signal: AbortSignal): Promise<T>;
  recorder(type: string, onProgress: (p: number) => void): Promise<T>;
  png(): Promise<T>;
}

/** Remembers, for the page's lifetime, that WebCodecs failed here, so a retry skips it. */
export interface ExportSession {
  webcodecsFailed: boolean;
}

export interface ExportHooks {
  onProgress(p: number): void;
  /** A path failed and the next one is starting. */
  onFallback(): void;
  log?(msg: string, err: unknown): void;
}

const ORDER: ExportPath[] = ['webcodecs', 'recorder', 'png'];

export async function runExport<T>(steps: ExportSteps<T>, session: ExportSession, hooks: ExportHooks): Promise<T> {
  const first = pickExportPath({
    webcodecsAvc: steps.webcodecsAvc && !session.webcodecsFailed,
    mediaRecorderTypes: steps.recorderType ? [steps.recorderType] : [],
  });
  for (const path of ORDER.slice(ORDER.indexOf(first))) {
    if (path === 'webcodecs') {
      try {
        return await watched(steps.webcodecs, hooks.onProgress, STALL_MS);
      } catch (err) {
        session.webcodecsFailed = true;
        hooks.log?.('ccwrapped: WebCodecs export failed, trying another way', err);
        hooks.onFallback();
      }
    } else if (path === 'recorder' && steps.recorderType) {
      try {
        return await steps.recorder(steps.recorderType, hooks.onProgress);
      } catch (err) {
        hooks.log?.('ccwrapped: recording failed, saving the summary card instead', err);
        hooks.onFallback();
      }
    }
  }
  return steps.png();
}

/**
 * Runs `work` with a stall watchdog: every progress report re-arms a `ms` timer, and
 * if it ever runs out the signal aborts and the promise rejects with a StallError,
 * even if `work` itself never settles.
 */
export function watched<T>(
  work: (onProgress: (p: number) => void, signal: AbortSignal) => Promise<T>,
  onProgress: (p: number) => void,
  ms: number,
): Promise<T> {
  const ctrl = new AbortController();
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (): boolean => {
      if (settled) return false;
      settled = true;
      clearTimeout(timer);
      return true;
    };
    const arm = (): void => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!finish()) return;
        const err = new StallError();
        ctrl.abort(err);
        reject(err);
      }, ms);
    };
    arm();
    let run: Promise<T>;
    try {
      run = work((p) => {
        if (settled) return; // a late report from a stalled encode must not move the bar
        arm();
        onProgress(p);
      }, ctrl.signal);
    } catch (err) {
      run = Promise.reject(err);
    }
    run.then(
      (v) => {
        if (finish()) resolve(v);
      },
      (err) => {
        if (finish()) reject(err);
      },
    );
  });
}

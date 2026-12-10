// Hands the finished file to the phone's share sheet (Save Video, Instagram), or
// downloads it on desktop and wherever sharing files isn't supported.
//
// iOS Safari only lets `navigator.share` run inside a user gesture, and encoding
// outlasts the gesture that started it, so the player calls this from a second tap.
// Nothing may be awaited before `share()` is called.

export type DeliverOutcome = 'shared' | 'downloaded' | 'retry';

export interface ShareEnv {
  /** `(pointer: coarse)`: a touch device, where the share sheet is how files get saved. */
  coarsePointer: boolean;
  /** `navigator.canShare({ files })`. */
  canShareFiles: boolean;
}

/** Share sheet only on touch devices that can share files; desktop always downloads (spec §7.3). */
export function shouldShare(env: ShareEnv): boolean {
  return env.coarsePointer && env.canShareFiles;
}

export interface DeliverDeps {
  coarsePointer(): boolean;
  canShare(data: ShareData): boolean;
  share(data: ShareData): Promise<void>;
  download(file: File): void;
}

export function browserDeliverDeps(): DeliverDeps {
  return {
    coarsePointer: () => window.matchMedia?.('(pointer: coarse)').matches ?? false,
    canShare: (data) => navigator.canShare?.(data) ?? false,
    share: (data) => navigator.share(data),
    download,
  };
}

/** Whether `deliver` would open the share sheet for this file (else it downloads). */
export function willShare(file: File, deps: DeliverDeps = browserDeliverDeps()): boolean {
  return shouldShare({ coarsePointer: deps.coarsePointer(), canShareFiles: deps.canShare({ files: [file] }) });
}

/** Share refusals in a row, for this page's lifetime. */
export interface ShareState {
  refusals: number;
}

const session: ShareState = { refusals: 0 };

/**
 * - `'shared'`: the share sheet opened (closing it unshared counts too: that's the user's choice).
 * - `'retry'`: the browser refused the share (NotAllowedError, e.g. the tap's activation expired);
 *   another tap should work, so don't download behind the user's back.
 * - `'downloaded'`: downloaded instead (desktop, no file sharing, any other share error, or a
 *   second refusal in a row: some in-app browsers report canShare and then always refuse).
 */
export async function deliver(
  file: File,
  deps: DeliverDeps = browserDeliverDeps(),
  state: ShareState = session,
): Promise<DeliverOutcome> {
  if (willShare(file, deps)) {
    try {
      // Files only: a title (or text) can make iOS drop "Save Video" from the sheet.
      await deps.share({ files: [file] });
      state.refusals = 0;
      return 'shared';
    } catch (err) {
      const name = (err as { name?: unknown } | null)?.name;
      if (name === 'AbortError') {
        state.refusals = 0;
        return 'shared';
      }
      if (name === 'NotAllowedError' && state.refusals === 0) {
        state.refusals = 1;
        return 'retry';
      }
    }
  }
  state.refusals = 0;
  deps.download(file);
  return 'downloaded';
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.append(a);
  a.click();
  a.remove();
  // Revoke later: some browsers start reading the URL after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

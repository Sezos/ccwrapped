// Hands the finished file to the phone's share sheet (Save Video, Instagram), or
// downloads it where sharing files isn't supported.
//
// iOS Safari only lets `navigator.share` run inside a user gesture, and encoding
// outlasts the gesture that started it, so the player calls this from a second tap.

export async function deliver(file: File): Promise<'shared' | 'downloaded'> {
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file], title: 'My year with Claude Code' });
      return 'shared';
    } catch (err) {
      // Closing the share sheet is a choice, not a failure.
      if ((err as { name?: unknown } | null)?.name === 'AbortError') return 'shared';
      // Anything else (e.g. NotAllowedError when the gesture expired): fall through to a download.
    }
  }
  download(file);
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

/** Whether `deliver` would open the share sheet for this file (else it downloads). */
export function canShareFile(file: File): boolean {
  return navigator.canShare?.({ files: [file] }) ?? false;
}

import type { ExecFileOptions } from 'node:child_process';

export interface OpenCommand {
  cmd: string;
  args: string[];
  options: ExecFileOptions;
}

/**
 * How to open `url` in the default browser on this platform.
 *
 * On Windows, `start` takes its first quoted argument as a window title, so it gets an empty `""`.
 * Node (libuv) would quote that again as `"\"\""`, which `start` reads as a path and opens the drive
 * root, so the arguments go to cmd verbatim. That is safe here only because our links use the
 * base64url alphabet after a fixed origin: no spaces and none of cmd's `& | < > ^ %`.
 */
export function openCommand(platform: NodeJS.Platform, url: string): OpenCommand {
  if (platform === 'darwin') return { cmd: 'open', args: [url], options: {} };
  if (platform === 'win32') {
    return { cmd: 'cmd', args: ['/c', 'start', '""', url], options: { windowsVerbatimArguments: true } };
  }
  return { cmd: 'xdg-open', args: [url], options: {} };
}

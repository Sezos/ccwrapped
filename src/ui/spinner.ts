import type { Out } from '../app.js';

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const INTERVAL_MS = 80;
const PINK = '\x1b[38;5;213m';
const DIM = '\x1b[2m';
const RESET = '\x1b[0m';

/** A one-line braille spinner. Does nothing unless enabled (default: the stream is a terminal). */
export function startSpinner(
  err: Out,
  initial: string,
  enabled = Boolean(err.isTTY),
): { stop(): void; update(message: string): void } {
  if (!enabled) return { stop() {}, update() {} };
  let i = 0;
  let message = initial;
  const draw = () => {
    err.write(`\r\x1b[K  ${PINK}${FRAMES[i % FRAMES.length]}${RESET} ${DIM}${message}${RESET}`);
    i++;
  };
  draw();
  const timer = setInterval(draw, INTERVAL_MS);
  timer.unref?.();
  let stopped = false;
  return {
    update(next: string) {
      if (stopped) return;
      message = next;
    },
    stop() {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      err.write('\r\x1b[K');
    },
  };
}

import { expect, test, vi } from 'vitest';
import { startSpinner } from '../../src/ui/spinner.js';

const sink = () => {
  const out: string[] = [];
  return {
    out,
    stream: {
      isTTY: true,
      write: (s: string) => {
        out.push(s);
        return true;
      },
    },
  };
};

test('update() shows the new message on the next frame and clears the old line', () => {
  vi.useFakeTimers();
  const { out, stream } = sink();
  const sp = startSpinner(stream, 'reading your history...', true);
  sp.update('reading your history... 3 of 9 files');
  vi.advanceTimersByTime(100);
  sp.stop();
  vi.useRealTimers();
  const redraw = out.find((s) => s.includes('3 of 9 files'));
  expect(redraw).toBeDefined();
  expect(redraw).toContain('\x1b[K');
});

test('update() is a no-op when disabled', () => {
  const { out, stream } = sink();
  const sp = startSpinner(stream, 'x', false);
  sp.update('y');
  sp.stop();
  expect(out).toEqual([]);
});

import { expect, test } from 'vitest';
import { openCommand } from '../src/open.js';

const url = 'https://ccwrapped.badral.dev/#abc-_DEF';

test('macOS uses open', () => {
  expect(openCommand('darwin', url)).toEqual({ cmd: 'open', args: [url], options: {} });
});

test('Linux and others use xdg-open', () => {
  expect(openCommand('linux', url)).toEqual({ cmd: 'xdg-open', args: [url], options: {} });
  expect(openCommand('freebsd', url)).toEqual({ cmd: 'xdg-open', args: [url], options: {} });
});

test('Windows passes arguments verbatim, so cmd sees an empty "" title and not the drive root', () => {
  const c = openCommand('win32', url);
  expect(c.cmd).toBe('cmd');
  expect(c.args).toEqual(['/c', 'start', '""', url]);
  // Without this, libuv re-quotes "" as \"\" and `start` opens the current drive's root.
  expect(c.options).toEqual({ windowsVerbatimArguments: true });
});

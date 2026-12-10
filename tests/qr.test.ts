import { expect, test } from 'vitest';
import { renderQr } from '../src/qr.js';

const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');

test('a 400-character URL fits in 80 columns and uses only half-blocks', () => {
  const url = `https://ccwrapped.badral.dev/#${Array.from({ length: 370 }, (_, i) => 'AbCd-_xYz09'[(i * 7) % 11]).join('')}`;
  expect(url.length).toBe(400);
  const out = renderQr(url);
  const lines = out.split('\n');
  expect(lines.length).toBeGreaterThan(10);
  for (const l of lines) {
    expect(strip(l).length).toBeLessThanOrEqual(80);
    expect(strip(l)).toMatch(/^[▀▄█ ]+$/);
    expect(l.startsWith('\x1b[47;30m')).toBe(true);
    expect(l.endsWith('\x1b[0m')).toBe(true);
  }
});

test('quiet zone: first and last rows are blank, side margins are 2 modules', () => {
  const lines = renderQr('https://ccwrapped.badral.dev/#abc').split('\n').map(strip);
  expect(lines[0]).toMatch(/^ +$/);
  expect(lines[lines.length - 1]).toMatch(/^ +$/);
  expect(lines[1].startsWith('  ')).toBe(true);
  expect(lines[1].endsWith('  ')).toBe(true);
});

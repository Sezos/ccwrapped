import { expect, test } from 'vitest';
import { parseCliArgs, UsageError } from '../src/args.js';

test('defaults', () => {
  expect(parseCliArgs([])).toEqual({
    year: undefined,
    hideProjects: false,
    open: false,
    json: false,
    qr: true,
    help: false,
    version: false,
  });
});

test('--year takes four digits', () => {
  expect(parseCliArgs(['--year', '2025']).year).toBe(2025);
  expect(() => parseCliArgs(['--year', '25'])).toThrow(UsageError);
  expect(() => parseCliArgs(['--year', 'abc'])).toThrow(UsageError);
});

test('flags', () => {
  const o = parseCliArgs(['--no-qr', '--hide-projects', '--open', '--json', '-h', '-v']);
  expect(o).toMatchObject({ qr: false, hideProjects: true, open: true, json: true, help: true, version: true });
});

test('unknown flags and positionals are usage errors', () => {
  expect(() => parseCliArgs(['--nope'])).toThrow(UsageError);
  expect(() => parseCliArgs(['extra'])).toThrow(UsageError);
});

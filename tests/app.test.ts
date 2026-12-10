import { join } from 'node:path';
import { expect, test } from 'vitest';
import { type AppDeps, run } from '../src/app.js';
import { URL_BUDGET } from '../src/shared/payload.js';
import { typical } from './fixtures/payload-stats.js';

type Sink = { buf: string; isTTY: boolean; write(s: string): boolean };
const sink = (): Sink => {
  const s: Sink = {
    buf: '',
    isTTY: false,
    write(x: string) {
      s.buf += x;
      return true;
    },
  };
  return s;
};

const FIXTURE = join(import.meta.dirname, 'fixtures', 'claude-home');
type Fake = AppDeps & { stdout: Sink; stderr: Sink; opened: string[] };

function fake(over: Partial<AppDeps> = {}): Fake {
  const opened: string[] = [];
  return {
    stdout: sink(),
    stderr: sink(),
    env: { CLAUDE_CONFIG_DIR: FIXTURE },
    home: '/Users/test',
    version: '0.1.0',
    now: () => new Date(2026, 5, 1),
    timeZone: 'UTC',
    openUrl: async (u) => {
      opened.push(u);
    },
    opened,
    ...over,
  } as Fake;
}

const tty = (d: Fake): Fake => {
  d.stdout.isTTY = true;
  return d;
};

test('prints summary, link and QR', async () => {
  const d = tty(fake());
  expect(await run([], d)).toBe(0);
  const out = d.stdout.buf;
  expect(out).toContain('ccwrapped · 2026');
  expect(out).toMatch(/^https:\/\/ccwrapped\.badral\.dev\/#/m);
  expect(out).toContain('▀');
  expect(d.stderr.buf).toBe('');
});

test('prints no QR when stdout is not a terminal (piped), but still the link', async () => {
  const d = fake();
  expect(await run([], d)).toBe(0);
  expect(d.stdout.buf).toMatch(/^https:\/\/ccwrapped\.badral\.dev\/#/m);
  expect(d.stdout.buf).not.toContain('▀');
  expect(d.stdout.buf).not.toContain('\x1b[');
});

test('--no-qr prints no half-blocks; --open opens once', async () => {
  const d = tty(fake());
  expect(await run(['--no-qr', '--open'], d)).toBe(0);
  expect(d.stdout.buf).not.toContain('▀');
  expect(d.opened).toHaveLength(1);
  expect(d.opened[0]).toMatch(/^https:\/\/ccwrapped\.badral\.dev\/#/);
});

test('--json prints stats and no URL', async () => {
  const d = fake();
  expect(await run(['--json'], d)).toBe(0);
  const j = JSON.parse(d.stdout.buf);
  expect(j.year).toBe(2026);
  expect(d.stdout.buf).not.toContain('ccwrapped.badral.dev');
  expect(d.stdout.buf).not.toContain('▀');
});

test('--help and --version', async () => {
  const d = fake();
  expect(await run(['--help'], d)).toBe(0);
  expect(d.stdout.buf).toContain('Unofficial. Not affiliated with Anthropic or Spotify.');
  const v = fake();
  expect(await run(['--version'], v)).toBe(0);
  expect(v.stdout.buf).toMatch(/^\d+\.\d+\.\d+\n$/);
});

test('usage errors exit 2', async () => {
  const d = fake();
  expect(await run(['--year', 'abc'], d)).toBe(2);
  expect(d.stderr.buf).toContain('--year');
});

test('--year defaults to the current year of now()', async () => {
  const d = fake({ now: () => new Date(2025, 5, 1) });
  expect(await run([], d)).toBe(0);
  expect(d.stdout.buf).toContain('ccwrapped · 2025');
});

test('missing config dir', async () => {
  const dir = join(FIXTURE, 'nope');
  const d = fake({ env: { CLAUDE_CONFIG_DIR: dir } });
  expect(await run([], d)).toBe(1);
  expect(d.stderr.buf).toBe(
    `No Claude Code history found in ${dir}. Use Claude Code for a bit, then run this again.\n`,
  );
});

test('year with no data', async () => {
  const d = fake();
  expect(await run(['--year', '2019'], d)).toBe(1);
  expect(d.stderr.buf).toBe('No Claude Code activity in 2019.\n');
});

test('dropped items and over-budget get dim notes, QR still printed', async () => {
  const stats = typical();
  const d = tty(
    fake({
      buildLink: () => ({
        url: 'https://ccwrapped.badral.dev/#x',
        stats,
        dropped: ['weeks', 'tools>3', 'projects>3', 'projectNames12', 'names12'],
        overBudget: true,
      }),
      selfCheck: () => true,
    }),
  );
  expect(await run([], d)).toBe(0);
  expect(d.stdout.buf).toContain(
    'Trimmed to fit the link: weekly strip, tools beyond 3, projects beyond 3, long project names shortened, long names shortened',
  );
  expect(d.stdout.buf).toContain(
    'Heads up: this link is long, so the QR code may be hard to scan. Use the link or --open instead.',
  );
  expect(d.stdout.buf).toContain('▀');
});

test('self-check failure prints the report message and exits 1 without a link', async () => {
  const d = fake({
    buildLink: () => ({ url: 'https://ccwrapped.badral.dev/#!!!', stats: typical(), dropped: [], overBudget: false }),
  });
  expect(await run([], d)).toBe(1);
  expect(d.stderr.buf).toBe(
    'Something went wrong building your link. Please report this at https://github.com/Sezos/ccwrapped/issues\n',
  );
  expect(d.stdout.buf).not.toContain('https://');
  expect(d.stdout.buf).not.toContain('▀');
});

test('a throw while packing prints the report message, not a stack trace', async () => {
  const d = fake({
    buildLink: () => {
      throw new Error('pack: date 2027-01-01 is outside year 2026');
    },
  });
  expect(await run([], d)).toBe(1);
  expect(d.stderr.buf).toBe(
    'Something went wrong building your link. Please report this at https://github.com/Sezos/ccwrapped/issues\n',
  );
  expect(d.stdout.buf).not.toContain('https://');
});

test('real link passes the self-check and fits the budget', async () => {
  const d = fake();
  await run([], d);
  const url = d.stdout.buf.split('\n').find((l) => l.startsWith('https://')) ?? '';
  expect(url.length).toBeLessThanOrEqual(URL_BUDGET);
});

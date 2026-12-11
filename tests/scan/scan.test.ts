import { cp, mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { listTranscriptFiles, scanTranscripts } from '../../src/scan/scan.js';

const FIXTURE = fileURLToPath(new URL('../fixtures/claude-home/projects', import.meta.url));
const OLD = '-Users-test-projects-beta/00000000-0000-4000-8000-000000000033.jsonl';
const name = (cwd: string) => cwd.split('/').pop() ?? null;
const opts = { year: 2026, timeZone: 'UTC', projectName: name };

let root: string;
let projects: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'ccwrapped-scan-'));
  projects = join(root, 'projects');
  await cp(FIXTURE, projects, { recursive: true });
  const old = new Date('2025-06-01T00:00:00Z');
  await utimes(join(projects, OLD), old, old);
});
afterAll(() => rm(root, { recursive: true, force: true }));

test('lists transcripts recursively, including subagents, and skips old files', async () => {
  const files = await listTranscriptFiles(projects, new Date('2026-01-01T00:00:00Z'));
  expect(files.map((f) => f.slice(projects.length + 1)).sort()).toEqual([
    '-Users-test-projects-alpha/00000000-0000-4000-8000-000000000011.jsonl',
    '-Users-test-projects-alpha/00000000-0000-4000-8000-000000000011/subagents/agent-a1.jsonl',
    '-Users-test-projects-beta/00000000-0000-4000-8000-000000000022.jsonl',
  ]);
});

test('exact totals for the fixture; the pre-year file is not read', async () => {
  const s = await scanTranscripts(projects, opts);
  expect(s.sessions).toBe(2);
  expect(
    Object.fromEntries([...s.days].map(([k, d]) => [k, [d.messages, d.prompts, d.tokens, d.sessions.size]])),
  ).toEqual({
    '2026-03-01': [4, 1, 270, 1],
    '2026-03-02': [2, 1, 135, 1],
    '2026-03-03': [2, 1, 135, 1],
  });
  expect(s.hours[10]).toBe(1);
  expect(s.hours[20]).toBe(1);
  expect(s.hours[1]).toBe(1);
  expect(Object.fromEntries(s.models)).toEqual({ 'claude-test-1': 4 });
  expect(Object.fromEntries(s.tools)).toEqual({ Read: 2, Bash: 1, Grep: 1 });
  expect(Object.fromEntries(s.projects)).toEqual({ alpha: 2, beta: 1 });
  expect(s.usage).toEqual({ input: 40, output: 80, cacheRead: 400, cacheWrite: 20 });
});

test('a 5 MB line does not stop the next prompt from counting', async () => {
  const dir = join(root, 'big', 'proj');
  await mkdir(dir, { recursive: true });
  const huge = `{"type":"user","pad":"${'x'.repeat(5 * 1024 * 1024)}"}\n`;
  const prompt =
    '{"isSidechain":false,"type":"user","message":{"role":"user","content":"hi"},"timestamp":"2026-05-05T10:00:00.000Z","cwd":"/Users/test/projects/big","sessionId":"00000000-0000-4000-8000-0000000000b1"}\n';
  await writeFile(join(dir, 'big.jsonl'), huge + prompt);
  const s = await scanTranscripts(join(root, 'big'), opts);
  expect(s.sessions).toBe(1);
  expect(s.days.get('2026-05-05')?.prompts).toBe(1);
});

test('a missing projects dir resolves to empty stats', async () => {
  const s = await scanTranscripts(join(root, 'nope'), opts);
  expect(s.sessions).toBe(0);
  expect(s.days.size).toBe(0);
  expect(s.hours).toEqual(new Array(24).fill(0));
});

test('an invalid time zone rejects with a clear error', async () => {
  await expect(scanTranscripts(projects, { ...opts, timeZone: 'Not/AZone' })).rejects.toThrow(/time ?zone/i);
});

test('a throwing projectName propagates instead of being swallowed', async () => {
  const boom = () => {
    throw new Error('boom');
  };
  await expect(scanTranscripts(projects, { ...opts, projectName: boom })).rejects.toThrow('boom');
});

test('reports progress once per file, ending at done === total', async () => {
  const calls: [number, number][] = [];
  const s = await scanTranscripts(projects, opts, (done, total) => calls.push([done, total]));
  expect(s.sessions).toBeGreaterThan(0);
  const total = calls[0]?.[1] ?? 0;
  expect(total).toBeGreaterThan(0);
  expect(calls).toHaveLength(total);
  expect(calls.every(([, t]) => t === total)).toBe(true);
  expect(calls.map(([d]) => d)).toEqual(Array.from({ length: total }, (_, i) => i + 1));
});

import { expect, test } from 'vitest';
import { Accumulator } from '../../src/scan/accumulate.js';
import type { ParsedRecord, Usage } from '../../src/scan/record.js';

const TZ = 'Asia/Ulaanbaatar';
const usage: Usage = { input: 1, output: 2, cacheRead: 3, cacheWrite: 4 };

const make = () => new Accumulator({ year: 2026, timeZone: TZ, projectName: (cwd) => cwd });

const assistant = (o: Partial<Extract<ParsedRecord, { kind: 'assistant' }>> = {}): ParsedRecord => ({
  kind: 'assistant',
  ts: new Date('2026-03-01T10:00:00Z'),
  sessionId: 's1',
  sidechain: false,
  msgId: 'm1',
  model: 'claude-test-1',
  usage,
  toolUses: [],
  ...o,
});

const prompt = (iso: string, cwd: string | null = '/p'): ParsedRecord => ({
  kind: 'prompt',
  ts: new Date(iso),
  sessionId: 's1',
  sidechain: false,
  cwd,
});

test('same msgId: one model reply and usage once, but two messages', () => {
  const a = make();
  a.add(assistant());
  a.add(assistant());
  const s = a.result();
  expect(s.models.get('claude-test-1')).toBe(1);
  expect(s.usage).toEqual(usage);
  expect([...s.days.values()][0]?.messages).toBe(2);
});

test('null msgId counts every record', () => {
  const a = make();
  a.add(assistant({ msgId: null }));
  a.add(assistant({ msgId: null }));
  expect(a.result().models.get('claude-test-1')).toBe(2);
  expect(a.result().usage.output).toBe(4);
});

test('the same tool_use id counts once; null ids count each', () => {
  const a = make();
  a.add(assistant({ msgId: 'm1', toolUses: [{ id: 't1', name: 'Read' }] }));
  a.add(assistant({ msgId: 'm1', toolUses: [{ id: 't1', name: 'Read' }] }));
  a.add(assistant({ msgId: 'm2', toolUses: [{ id: null, name: 'Bash' }] }));
  a.add(assistant({ msgId: 'm3', toolUses: [{ id: null, name: 'Bash' }] }));
  expect(Object.fromEntries(a.result().tools)).toEqual({ Read: 1, Bash: 2 });
});

test('sidechain assistant adds tools and tokens but no message and no session', () => {
  const a = make();
  a.add(assistant({ sidechain: true, sessionId: 'sub', toolUses: [{ id: 't1', name: 'Grep' }] }));
  const s = a.result();
  expect(s.tools.get('Grep')).toBe(1);
  expect(s.sessions).toBe(0);
  const day = [...s.days.values()][0];
  expect(day?.messages).toBe(0);
  expect(day?.tokens).toBe(10);
  expect(day?.sessions.size).toBe(0);
});

test('a prompt lands in the local hour and local day of the time zone', () => {
  const a = make();
  a.add(prompt('2026-03-01T20:10:00Z'));
  const s = a.result();
  expect(s.hours[4]).toBe(1);
  expect(s.hours.reduce((x, y) => x + y, 0)).toBe(1);
  expect(s.days.get('2026-03-02')).toMatchObject({ messages: 1, prompts: 1 });
  expect(s.projects.get('/p')).toBe(1);
});

test('records outside the year are ignored entirely', () => {
  const a = make();
  a.add(prompt('2025-06-01T10:00:00Z'));
  a.add(prompt('2027-06-01T10:00:00Z'));
  a.add(assistant({ ts: new Date('2025-06-01T10:00:00Z') }));
  const s = a.result();
  expect(s.days.size).toBe(0);
  expect(s.sessions).toBe(0);
  expect(s.usage).toEqual({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
  expect(s.models.size).toBe(0);
});

test('day tokens sum input + output + cacheRead + cacheWrite of deduped replies', () => {
  const a = make();
  a.add(assistant({ msgId: 'm1' }));
  a.add(assistant({ msgId: 'm1' }));
  a.add(assistant({ msgId: 'm2' }));
  expect(a.result().days.get('2026-03-01')?.tokens).toBe(20);
});

test('a null projectName skips the project but the prompt still counts', () => {
  const a = new Accumulator({ year: 2026, timeZone: TZ, projectName: () => null });
  a.add(prompt('2026-03-01T10:00:00Z'));
  const s = a.result();
  expect(s.projects.size).toBe(0);
  expect(s.days.get('2026-03-01')?.prompts).toBe(1);
});

test('non-prompt user records count as messages and sessions, not prompts', () => {
  const a = make();
  a.add({ kind: 'user', ts: new Date('2026-03-01T10:00:00Z'), sessionId: 's9', sidechain: false });
  const s = a.result();
  expect(s.sessions).toBe(1);
  expect(s.days.get('2026-03-01')).toMatchObject({ messages: 1, prompts: 0 });
  expect(s.hours.reduce((x, y) => x + y, 0)).toBe(0);
});

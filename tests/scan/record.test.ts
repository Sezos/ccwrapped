import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parseRecord } from '../../src/scan/record.js';

const fx = (name: string): string =>
  readFileSync(new URL(`../fixtures/records/${name}.jsonl`, import.meta.url), 'utf8').trim();

const SID = '00000000-0000-4000-8000-000000000001';
const TS = new Date('2026-03-01T10:00:00.000Z');

test('string-content main-thread user record is a prompt with its cwd', () => {
  expect(parseRecord(fx('prompt-string'))).toEqual({
    kind: 'prompt',
    ts: TS,
    sessionId: SID,
    sidechain: false,
    cwd: '/Users/test/projects/demo',
  });
});

test('user record with a text block is a prompt', () => {
  expect(parseRecord(fx('prompt-text'))?.kind).toBe('prompt');
});

test('user record with only tool_result blocks is a plain user record', () => {
  expect(parseRecord(fx('user-tool-result'))).toEqual({
    kind: 'user',
    ts: TS,
    sessionId: SID,
    sidechain: false,
  });
});

test('isMeta and isCompactSummary records are not prompts', () => {
  expect(parseRecord(fx('user-meta'))?.kind).toBe('user');
  expect(parseRecord(fx('user-compact'))?.kind).toBe('user');
});

test('sidechain user record is a user record flagged sidechain', () => {
  expect(parseRecord(fx('user-sidechain'))).toEqual({
    kind: 'user',
    ts: TS,
    sessionId: SID,
    sidechain: true,
  });
});

test('assistant record maps model, usage and tool uses', () => {
  expect(parseRecord(fx('assistant'))).toEqual({
    kind: 'assistant',
    ts: TS,
    sessionId: SID,
    sidechain: false,
    msgId: 'msg_test1',
    model: 'claude-test-model',
    usage: { input: 10, output: 20, cacheRead: 30, cacheWrite: 40 },
    toolUses: [
      { id: 'toolu_test1', name: 'Bash' },
      { id: null, name: 'Read' },
    ],
  });
});

test('missing usage fields count as 0 and missing ids are null', () => {
  const r = parseRecord(fx('assistant-sparse'));
  expect(r).toMatchObject({
    kind: 'assistant',
    sidechain: true,
    msgId: null,
    usage: { input: 0, output: 5, cacheRead: 0, cacheWrite: 0 },
    toolUses: [],
  });
});

test('synthetic model becomes null and absent usage stays null', () => {
  expect(parseRecord(fx('assistant-synthetic'))).toMatchObject({
    kind: 'assistant',
    model: null,
    usage: null,
  });
});

test('other record types are ignored', () => {
  for (const n of ['api-request', 'attachment', 'queue-operation']) {
    expect(parseRecord(fx(n))).toBeNull();
  }
});

test('missing or invalid timestamp is ignored', () => {
  expect(parseRecord(fx('no-timestamp'))).toBeNull();
  expect(parseRecord(fx('bad-timestamp'))).toBeNull();
});

test('also accepts a space after the colon', () => {
  const line = fx('user-sidechain').replace('"type":"user"', '"type": "user"');
  expect(parseRecord(line)?.kind).toBe('user');
});

test('garbage never throws', () => {
  for (const s of ['{not json "type":"user"', '', '[]', 'null', '{"type":"user"}', '"type":"user"']) {
    expect(parseRecord(s)).toBeNull();
  }
});

const userLine = (content: unknown): string =>
  JSON.stringify({
    isSidechain: false,
    type: 'user',
    message: { role: 'user', content },
    timestamp: '2026-03-01T10:00:00.000Z',
    cwd: '/Users/test/projects/demo',
    sessionId: SID,
  });

for (const tag of [
  'task-notification',
  'system-reminder',
  'local-command-stdout',
  'local-command-stderr',
  'local-command-caveat',
  'bash-stdout',
  'bash-stderr',
]) {
  test(`<${tag}> content is a user record, not a prompt (string and text block)`, () => {
    expect(parseRecord(userLine(`  \n<${tag}>placeholder</${tag}>`))?.kind).toBe('user');
    expect(parseRecord(userLine([{ type: 'text', text: `<${tag}>x</${tag}>` }]))?.kind).toBe('user');
  });
}

test('slash command and bash input stay prompts', () => {
  expect(parseRecord(userLine('<command-name>/demo</command-name>'))?.kind).toBe('prompt');
  expect(parseRecord(userLine([{ type: 'text', text: '<bash-input>ls</bash-input>' }]))?.kind).toBe('prompt');
});

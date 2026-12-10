import { join } from 'node:path';
import { expect, test } from 'vitest';
import { claudeDir } from '../src/paths.js';

test('claudeDir prefers CLAUDE_CONFIG_DIR', () => {
  expect(claudeDir({ CLAUDE_CONFIG_DIR: '/x/cfg' }, '/home/u')).toBe('/x/cfg');
  expect(claudeDir({}, '/home/u')).toBe(join('/home/u', '.claude'));
});

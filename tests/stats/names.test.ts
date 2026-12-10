import { describe, expect, it } from 'vitest';
import { friendlyModel, friendlyTool, projectName } from '../../src/stats/names.js';

describe('friendlyModel', () => {
  it('formats known families', () => {
    expect(friendlyModel('claude-opus-5-5')).toBe('Opus 5.5');
    expect(friendlyModel('claude-haiku-4-5-20251001')).toBe('Haiku 4.5');
    expect(friendlyModel('claude-sonnet-5')).toBe('Sonnet 5');
    expect(friendlyModel('claude-fable-5-2')).toBe('Fable 5.2');
  });
  it('passes unknown ids through and drops synthetic/empty', () => {
    expect(friendlyModel('some-new-model')).toBe('some-new-model');
    expect(friendlyModel('<synthetic>')).toBeNull();
    expect(friendlyModel('')).toBeNull();
  });
});

describe('friendlyTool', () => {
  it('passes plain tools through', () => {
    expect(friendlyTool('Bash')).toBe('Bash');
  });
  it('derives MCP display names from the server segment', () => {
    expect(friendlyTool('mcp__claude-in-chrome__computer')).toBe('Claude in Chrome');
    expect(friendlyTool('mcp__Claude_Browser__browser_batch')).toBe('Claude Browser');
    expect(friendlyTool('mcp__plugin_small-business_shopify__graphql_query')).toBe('Shopify');
  });
  it('excludes bookkeeping tools', () => {
    expect(friendlyTool('mcp__ccd_turn__wrap_up')).toBeNull();
    expect(friendlyTool('SubagentHandback')).toBeNull();
  });
});

describe('projectName', () => {
  it('takes the last path segment on both separators', () => {
    expect(projectName('/Users/b/projects/ph/demo_app', '/Users/b')).toBe('demo_app');
    expect(projectName('C:\\Users\\b\\code\\Тулга 🚀', 'C:\\Users\\b')).toBe('Тулга 🚀');
  });
  it('is null for home, with trailing separators trimmed', () => {
    expect(projectName('/Users/b', '/Users/b')).toBeNull();
    expect(projectName('/Users/b/', '/Users/b')).toBeNull();
    expect(projectName('C:\\Users\\b\\', 'C:\\Users\\b')).toBeNull();
  });
  it('is null for desktop scratch workspaces', () => {
    expect(projectName('/Users/b/Library/Application Support/Claude/scratch-workspaces/x/y', '/Users/b')).toBeNull();
    expect(
      projectName('C:\\Users\\b\\AppData\\Roaming\\Application Support\\Claude\\scratch-workspaces\\x', 'C:\\Users\\b'),
    ).toBeNull();
  });
});

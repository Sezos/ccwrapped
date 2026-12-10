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
    expect(friendlyModel('   ')).toBeNull();
  });
  it('drops the claude- prefix from unknown ids (spec 6.2)', () => {
    expect(friendlyModel('claude-mystery-preview')).toBe('mystery-preview');
    expect(friendlyModel('claude-')).toBeNull();
  });
  it('normalises Bedrock ids so they merge with the friendly names', () => {
    expect(friendlyModel('anthropic.claude-opus-5-5-v1:0')).toBe('Opus 5.5');
    expect(friendlyModel('us.anthropic.claude-sonnet-4-5-20250929-v1:0')).toBe('Sonnet 4.5');
    expect(friendlyModel('eu.anthropic.claude-haiku-4-5-20251001-v1:0')).toBe('Haiku 4.5');
    expect(friendlyModel('global.anthropic.claude-opus-5-5-v1')).toBe('Opus 5.5');
    expect(
      friendlyModel('arn:aws:bedrock:us-east-1:000000000000:inference-profile/us.anthropic.claude-opus-5-5-v1:0'),
    ).toBe('Opus 5.5');
  });
  it('normalises Vertex ids (@date)', () => {
    expect(friendlyModel('claude-opus-5-5@20261001')).toBe('Opus 5.5');
    expect(friendlyModel('claude-sonnet-4@20250514')).toBe('Sonnet 4');
  });
  it('formats older version-first ids', () => {
    expect(friendlyModel('claude-3-5-sonnet-20241022')).toBe('Sonnet 3.5');
    expect(friendlyModel('claude-3-5-sonnet-v2@20241022')).toBe('Sonnet 3.5');
    expect(friendlyModel('anthropic.claude-3-haiku-20240307-v1:0')).toBe('Haiku 3');
  });
  it('drops the provider prefix from unknown provider ids too', () => {
    expect(friendlyModel('us.anthropic.claude-mystery-v1:0')).toBe('mystery');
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
  it('excludes empty and whitespace-only names', () => {
    expect(friendlyTool('')).toBeNull();
    expect(friendlyTool('   ')).toBeNull();
    expect(friendlyTool('\t\n')).toBeNull();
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
  it('matches home on Windows regardless of case and separator', () => {
    const home = 'C:\\Users\\Bat';
    expect(projectName('c:\\users\\bat', home, 'win32')).toBeNull();
    expect(projectName('C:/Users/Bat/', home, 'win32')).toBeNull();
    expect(projectName('C:\\USERS\\BAT\\\\', home, 'win32')).toBeNull();
    expect(projectName('C:\\Users\\Bat\\code', home, 'win32')).toBe('code');
  });
  it('stays case-sensitive off Windows', () => {
    expect(projectName('/Users/Bat', '/Users/bat', 'linux')).toBe('Bat');
    expect(projectName('/Users/bat', '/Users/bat', 'linux')).toBeNull();
  });
  it('is null for desktop scratch workspaces', () => {
    expect(projectName('/Users/b/Library/Application Support/Claude/scratch-workspaces/x/y', '/Users/b')).toBeNull();
    expect(
      projectName('C:\\Users\\b\\AppData\\Roaming\\Application Support\\Claude\\scratch-workspaces\\x', 'C:\\Users\\b'),
    ).toBeNull();
  });
});

import { join } from 'node:path';

/** Claude Code's config directory: CLAUDE_CONFIG_DIR if set, else ~/.claude. */
export function claudeDir(env: NodeJS.ProcessEnv, home: string): string {
  return env.CLAUDE_CONFIG_DIR || join(home, '.claude');
}

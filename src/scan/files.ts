import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

/** Every *.jsonl under projectsDir (recursively, so subagent transcripts are found) modified at or after notBefore. */
export async function listTranscriptFiles(projectsDir: string, notBefore: Date): Promise<string[]> {
  const out: string[] = [];
  const walk = async (dir: string): Promise<void> => {
    let entries: import('node:fs').Dirent[];
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    await Promise.all(
      entries.map(async (e) => {
        const p = join(dir, e.name);
        if (e.isDirectory()) return walk(p);
        if (!e.isFile() || !e.name.endsWith('.jsonl')) return;
        try {
          if ((await stat(p)).mtime >= notBefore) out.push(p);
        } catch {
          // vanished between readdir and stat
        }
      }),
    );
  };
  await walk(projectsDir);
  return out.sort();
}

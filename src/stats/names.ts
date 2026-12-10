const MODEL = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/;
const SMALL_WORDS = new Set(['in', 'of', 'and', 'the', 'for', 'to']);

/** Display name for a raw model id; null for synthetic or empty ids. */
export function friendlyModel(id: string): string | null {
  if (id === '' || id === '<synthetic>') return null;
  const m = MODEL.exec(id);
  if (!m) return id;
  const family = m[1][0].toUpperCase() + m[1].slice(1);
  return `${family} ${m[2]}${m[3] === undefined ? '' : `.${m[3]}`}`;
}

function titleCase(s: string): string {
  return s
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((w, i) => {
      const lower = w.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return w[0].toUpperCase() + w.slice(1);
    })
    .join(' ');
}

/** Display name for a raw tool name; null means "exclude". */
export function friendlyTool(name: string): string | null {
  if (name === 'SubagentHandback') return null;
  if (!name.startsWith('mcp__')) return name;
  const server = name.split('__')[1] ?? '';
  if (server === '' || server.startsWith('ccd_')) return null;
  const stripped = server.replace(/^plugin_[^_]+_/, '');
  const display = titleCase(stripped);
  return display === '' ? null : display;
}

/** Project label for a working directory; null for home and desktop scratch spaces. */
export function projectName(cwd: string, home: string): string | null {
  const trim = (p: string): string => p.replace(/[\\/]+$/, '');
  const path = trim(cwd);
  if (path === trim(home)) return null;
  if (/Application Support[\\/]Claude[\\/]scratch-workspaces/.test(path)) return null;
  const name = path.split(/[\\/]/).pop() ?? '';
  return name === '' ? null : name;
}

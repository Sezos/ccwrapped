const MODEL = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/;
/** Claude 3.x ids put the version first: claude-3-5-sonnet-20241022. */
const MODEL_OLD = /^claude-(\d+)(?:-(\d{1,2}))?-([a-z]+)(?:-\d{8})?$/;
const SMALL_WORDS = new Set(['in', 'of', 'and', 'the', 'for', 'to']);

const cap = (w: string): string => w[0].toUpperCase() + w.slice(1);

/**
 * Bedrock and Vertex wrap the same models in other ids. Reduce them to the first-party form:
 * `arn:...:inference-profile/us.anthropic.claude-opus-5-5-v1:0` and `claude-opus-5-5@20261001`
 * both become `claude-opus-5-5`.
 */
function normaliseModelId(id: string): string {
  return id
    .trim()
    .replace(/^.*\//, '') // Bedrock ARN path
    .replace(/^(?:[a-z]{2,6}\.)?anthropic\./, '') // Bedrock region/global prefix
    .replace(/@\d{8}$/, '') // Vertex date
    .replace(/-v\d+(?::\d+)?$/, ''); // Bedrock -v1:0, Vertex -v2
}

/** Display name for a raw model id; null for synthetic or empty ids. */
export function friendlyModel(raw: string): string | null {
  const id = normaliseModelId(raw);
  if (id === '' || id === '<synthetic>') return null;
  const m = MODEL.exec(id);
  if (m) return `${cap(m[1])} ${m[2]}${m[3] === undefined ? '' : `.${m[3]}`}`;
  const o = MODEL_OLD.exec(id);
  if (o) return `${cap(o[3])} ${o[1]}${o[2] === undefined ? '' : `.${o[2]}`}`;
  // Unknown: shown as-is without the claude- prefix (spec 6.2).
  const bare = id.replace(/^claude-/, '');
  return bare === '' ? null : bare;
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
  // A blank name would make an empty label, which the link's self-check rejects.
  if (name.trim() === '' || name === 'SubagentHandback') return null;
  if (!name.startsWith('mcp__')) return name;
  const server = name.split('__')[1] ?? '';
  if (server === '' || server.startsWith('ccd_')) return null;
  const stripped = server.replace(/^plugin_[^_]+_/, '');
  const display = titleCase(stripped);
  return display === '' ? null : display;
}

/** Project label for a working directory; null for home and desktop scratch spaces. */
export function projectName(cwd: string, home: string, platform: NodeJS.Platform = process.platform): string | null {
  const trim = (p: string): string => p.replace(/[\\/]+$/, '');
  // Windows paths are case-insensitive and take either separator.
  const key = (p: string): string => (platform === 'win32' ? trim(p).replace(/\//g, '\\').toLowerCase() : trim(p));
  const path = trim(cwd);
  if (key(cwd) === key(home)) return null;
  if (/Application Support[\\/]Claude[\\/]scratch-workspaces/.test(path)) return null;
  const name = path.split(/[\\/]/).pop() ?? '';
  return name === '' ? null : name;
}

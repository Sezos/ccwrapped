export interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export type ParsedRecord =
  | { kind: 'prompt'; ts: Date; sessionId: string; sidechain: false; cwd: string | null }
  | { kind: 'user'; ts: Date; sessionId: string; sidechain: boolean }
  | {
      kind: 'assistant';
      ts: Date;
      sessionId: string;
      sidechain: boolean;
      msgId: string | null;
      model: string | null;
      usage: Usage | null;
      toolUses: { id: string | null; name: string }[];
    };

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function mapUsage(u: unknown): Usage | null {
  if (!isObj(u)) return null;
  return {
    input: num(u.input_tokens),
    output: num(u.output_tokens),
    cacheRead: num(u.cache_read_input_tokens),
    cacheWrite: num(u.cache_creation_input_tokens),
  };
}

function isPromptContent(content: unknown): boolean {
  if (typeof content === 'string') return true;
  return Array.isArray(content) && content.some((b) => isObj(b) && b.type === 'text');
}

/** Parse one transcript line. Returns null for anything we do not count; never throws. */
export function parseRecord(line: string): ParsedRecord | null {
  // Cheap pre-filter: skip JSON.parse for lines that cannot be user/assistant records.
  if (!/"type"\s*:\s*"(?:user|assistant)"/.test(line)) {
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    return null;
  }
  if (!isObj(raw)) return null;
  if (raw.type !== 'user' && raw.type !== 'assistant') return null;

  const tsStr = str(raw.timestamp);
  const sessionId = str(raw.sessionId);
  if (tsStr === null || sessionId === null) return null;
  const ts = new Date(tsStr);
  if (Number.isNaN(ts.getTime())) return null;

  const sidechain = raw.isSidechain === true;
  const message = isObj(raw.message) ? raw.message : {};

  if (raw.type === 'user') {
    if (sidechain || raw.isMeta === true || raw.isCompactSummary === true) {
      return { kind: 'user', ts, sessionId, sidechain };
    }
    if (isPromptContent(message.content)) {
      return { kind: 'prompt', ts, sessionId, sidechain: false, cwd: str(raw.cwd) };
    }
    return { kind: 'user', ts, sessionId, sidechain };
  }

  const model = str(message.model);
  const toolUses: { id: string | null; name: string }[] = [];
  if (Array.isArray(message.content)) {
    for (const b of message.content) {
      if (isObj(b) && b.type === 'tool_use' && typeof b.name === 'string') {
        toolUses.push({ id: str(b.id), name: b.name });
      }
    }
  }
  return {
    kind: 'assistant',
    ts,
    sessionId,
    sidechain,
    msgId: str(message.id),
    model: model === null || model === '<synthetic>' ? null : model,
    usage: mapUsage(message.usage),
    toolUses,
  };
}

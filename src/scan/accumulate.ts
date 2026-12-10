import { dayKey, localHour } from '../shared/day.js';
import type { ParsedRecord, Usage } from './record.js';

export interface TranscriptDay {
  messages: number;
  prompts: number;
  tokens: number;
  sessions: Set<string>;
}

export interface TranscriptStats {
  days: Map<string, TranscriptDay>;
  sessions: number;
  hours: number[];
  models: Map<string, number>;
  tools: Map<string, number>;
  projects: Map<string, number>;
  usage: Usage;
}

export interface AccumulatorOptions {
  year: number;
  timeZone?: string;
  projectName: (cwd: string) => string | null;
}

const bump = (m: Map<string, number>, k: string): void => {
  m.set(k, (m.get(k) ?? 0) + 1);
};

/** Folds parsed records into per-day totals. Records outside `year` are ignored. */
export class Accumulator {
  private readonly days = new Map<string, TranscriptDay>();
  private readonly sessionIds = new Set<string>();
  private readonly hours: number[] = new Array(24).fill(0);
  private readonly models = new Map<string, number>();
  private readonly tools = new Map<string, number>();
  private readonly projects = new Map<string, number>();
  private readonly usage: Usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  private readonly seenMsgIds = new Set<string>();
  private readonly seenToolIds = new Set<string>();

  constructor(private readonly o: AccumulatorOptions) {}

  add(r: ParsedRecord): void {
    const key = dayKey(r.ts, this.o.timeZone);
    if (key.slice(0, 4) !== String(this.o.year)) return;

    let day = this.days.get(key);
    if (!day) {
      day = { messages: 0, prompts: 0, tokens: 0, sessions: new Set() };
      this.days.set(key, day);
    }

    if (!r.sidechain) {
      day.messages++;
      day.sessions.add(r.sessionId);
      this.sessionIds.add(r.sessionId);
    }

    if (r.kind === 'prompt') {
      day.prompts++;
      this.hours[localHour(r.ts, this.o.timeZone)]++;
      const project = r.cwd === null ? null : this.o.projectName(r.cwd);
      if (project !== null) bump(this.projects, project);
      return;
    }
    if (r.kind !== 'assistant') return;

    for (const t of r.toolUses) {
      if (t.id !== null) {
        if (this.seenToolIds.has(t.id)) continue;
        this.seenToolIds.add(t.id);
      }
      bump(this.tools, t.name);
    }

    if (r.msgId !== null) {
      if (this.seenMsgIds.has(r.msgId)) return;
      this.seenMsgIds.add(r.msgId);
    }
    if (r.model !== null) bump(this.models, r.model);
    if (r.usage) {
      const u = r.usage;
      this.usage.input += u.input;
      this.usage.output += u.output;
      this.usage.cacheRead += u.cacheRead;
      this.usage.cacheWrite += u.cacheWrite;
      day.tokens += u.input + u.output + u.cacheRead + u.cacheWrite;
    }
  }

  result(): TranscriptStats {
    return {
      days: this.days,
      sessions: this.sessionIds.size,
      hours: this.hours,
      models: this.models,
      tools: this.tools,
      projects: this.projects,
      usage: this.usage,
    };
  }
}

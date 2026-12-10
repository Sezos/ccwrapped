# ccwrapped Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npx ccwrapped` reads the user's local Claude Code history, prints a link and a QR code, and `ccwrapped.badral.dev` plays it back as a Wrapped-style slide video that exports to a 1080×1920 MP4 on the phone.

**Architecture:** One repo. The root is the npm package (CLI in `src/`, like ghflex). `src/shared/` is pure TypeScript with no Node imports: the stats type, payload packing, personality rules and slide selection. Both the CLI and the Vite site in `site/` import it. The site draws every slide on a `<canvas>` from pure layout functions that return draw operations, so the live player and the video export share one code path.

**Tech Stack:** TypeScript 7, Node 22+, Biome, Vitest (as in ghflex); `qrcode` (pure JS) in the CLI; Vite plus `mediabunny` (WebCodecs MP4) in the site; Vercel static hosting.

**Spec:** `docs/superpowers/specs/2026-12-10-ccwrapped-design.md`. Read it before starting any task.

**Layout deviation from the spec (§8):** the spec says `cli/` and `site/`. This plan keeps the CLI at the repo root (`src/`) so the published package and the CI mirror ghflex. The two parts and the shared module are unchanged.

## Global Constraints

- Node `>=22` (`engines`); ESM (`"type": "module"`); no native modules in the CLI's dependencies; the CLI makes no network calls and sends no telemetry.
- Config dir: `$CLAUDE_CONFIG_DIR` if set, else `<homedir>/.claude`.
- **Message (verified 2026-12-10 against Badral's data):** a message is a raw `user` or `assistant` record with `isSidechain !== true`, with no dedupe. This matches `stats-cache.json`'s `messageCount`: on Badral's data, messages per tool call has a median of 1.25 in the cache and 1.27 in transcripts under this rule, against 3.04 with subagent records counted too. Cache `toolCallCount` includes subagent tool calls, and so do ours.
- Prompts, hours, models, tools and projects come from transcripts only. Messages, sessions, active days, streak and busiest day merge transcripts with the cache. Tokens merge transcripts with the cache's `dailyModelTokens`.
- Day keys are `YYYY-MM-DD` in the machine's local timezone (tests inject a timezone).
- Site origin `https://ccwrapped.badral.dev`. The whole link is **≤ 400 characters**. The terminal QR code is **≤ 80 columns**.
- Story frame is 1080×1920. No text in the top **250 px** or bottom **340 px**. Export at 30 fps, H.264 MP4.
- Copy rules: the headline number is always "messages", never "prompts". Every place the site or README names the product shows "Unofficial. Not affiliated with Anthropic or Spotify." No Claude logo or starburst and no Spotify styling. No music. No dollar figures.
- Lint, format, test and CI match ghflex: Biome 2.6 (single quotes, 2-space indent, line width 120), Vitest, `tsc` build, CI on Node 22 and 24.

## Review Focus

1. **A heavy history (Badral: 2,347 files, 6.7 GB, single lines of several MB):** the scan streams, never loads a whole file, and finishes. Task 3 has a giant-line test plus a timed run on the real `~/.claude`.
2. **Day boundaries in non-UTC timezones:** a record at `2026-03-01T23:30Z` counts on Mar 2 in `Asia/Ulaanbaatar`, and a Dec 31 late-night record in UTC−5 doesn't leak into the next year. Task 3 test.
3. **Empty or missing history (new user, wrong config dir, no data in the chosen year):** a one-line friendly message and exit code 1, never a stack trace and never a link full of zeros. Task 8 tests.
4. **Unusual project names (Cyrillic, emoji, 60-character names, Windows `C:\…` paths):** the name is the last segment, survives the payload round trip, and the slide shrinks or truncates it inside the frame. Tasks 5, 6 and 11 tests.
5. **A damaged link (cut off by a chat app, an old or newer version, random junk after `#`):** the site shows the "run `npx ccwrapped`" page, never a blank screen or a half-drawn video. Task 9 test.

---

### Task 1: Repo scaffold, config dir and day keys

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.build.json`, `biome.json`, `vitest.config.ts`, `.gitignore`, `LICENSE` (MIT, Badral), `.github/workflows/ci.yml`
- Create: `src/paths.ts`, `src/shared/day.ts`
- Test: `tests/paths.test.ts`, `tests/shared/day.test.ts`

**Interfaces:**
- Produces: `claudeDir(env: NodeJS.ProcessEnv, home: string): string`; `dayKey(d: Date, timeZone?: string): string` (`YYYY-MM-DD`); `localHour(d: Date, timeZone?: string): number`; `dayOfYear(key: string): number` (Jan 1 = 0); `keyFromDayOfYear(year: number, doy: number): string`; `addDays(key: string, n: number): string`.

- [ ] **Step 1: Copy the tooling from ghflex.** Copy `tsconfig.json`, `tsconfig.build.json`, `biome.json` and `ci.yml` from `/Users/badral/projects/ghflex` verbatim. Add `"site"` to biome's `files.includes` excludes for `site/dist`, and change the CI smoke step to `node dist/cli.js --help`. `package.json` gets name `ccwrapped`, version `0.1.0`, bin `ccwrapped → dist/cli.js`, `files: ["dist","README.md","LICENSE"]`, the same scripts and devDependencies as ghflex, and description "Your year with Claude Code, as a story you can post. Unofficial." `vitest.config.ts` includes `tests/**/*.test.ts` and `site/tests/**/*.test.ts`.
- [ ] **Step 2: Write the failing tests.**

```ts
test('claudeDir prefers CLAUDE_CONFIG_DIR', () => {
  expect(claudeDir({ CLAUDE_CONFIG_DIR: '/x/cfg' }, '/home/u')).toBe('/x/cfg');
  expect(claudeDir({}, '/home/u')).toBe(join('/home/u', '.claude'));
});
test('dayKey uses the given time zone', () => {
  expect(dayKey(new Date('2026-03-01T23:30:00Z'), 'Asia/Ulaanbaatar')).toBe('2026-03-02');
  expect(dayKey(new Date('2027-01-01T03:00:00Z'), 'America/New_York')).toBe('2026-12-31');
  expect(localHour(new Date('2026-03-01T20:10:00Z'), 'Asia/Ulaanbaatar')).toBe(4);
});
test('day-of-year round trip', () => {
  expect(dayOfYear('2026-01-01')).toBe(0);
  expect(dayOfYear('2026-12-31')).toBe(364);
  expect(keyFromDayOfYear(2024, 365)).toBe('2024-12-31');
  expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
});
```

- [ ] **Step 3: Run** `npx vitest run tests/paths.test.ts tests/shared/day.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 4: Implement.** `dayKey` and `localHour` use `Intl.DateTimeFormat('en-CA', { timeZone, … })`. `src/shared/day.ts` must not import from `node:`.
- [ ] **Step 5: Run** `npm run lint && npm run typecheck && npm test`. Expected: all pass.
- [ ] **Step 6: Commit** `chore: scaffold ccwrapped with config dir and day helpers`.

### Task 2: Tolerant transcript record parser

**Files:**
- Create: `src/scan/record.ts`
- Test: `tests/scan/record.test.ts`, `tests/fixtures/records/*.jsonl` (small hand-made lines covering each case below; copy real shapes from `~/.claude/projects`, with text replaced)

**Interfaces:**
- Produces:

```ts
export interface Usage { input: number; output: number; cacheRead: number; cacheWrite: number }
export type ParsedRecord =
  | { kind: 'prompt'; ts: Date; sessionId: string; sidechain: false; cwd: string | null }
  | { kind: 'user'; ts: Date; sessionId: string; sidechain: boolean }
  | { kind: 'assistant'; ts: Date; sessionId: string; sidechain: boolean; msgId: string | null;
      model: string | null; usage: Usage | null; toolUses: { id: string | null; name: string }[] };
export function parseRecord(line: string): ParsedRecord | null;
```

- [ ] **Step 1: Write the failing tests.** One test per case:
  - a string-content main-thread user record → `kind: 'prompt'` with its `cwd`
  - a user record with a `text` block → `'prompt'`
  - a user record with only `tool_result` blocks → `'user'`
  - `isMeta: true` → `'user'`
  - `isCompactSummary: true` → `'user'`
  - a sidechain user record with string content → `'user'` with `sidechain: true`
  - an assistant record → model, `usage` mapped from `input_tokens`/`output_tokens`/`cache_read_input_tokens`/`cache_creation_input_tokens` (missing fields → 0), and `toolUses` from `tool_use` blocks
  - model `<synthetic>` → `model: null`
  - `type: 'api-request'`, `attachment`, `queue-operation` → `null`
  - a missing or invalid `timestamp` → `null`
  - invalid JSON, `''`, `'[]'`, `'null'` → `null`, never a throw
- [ ] **Step 2: Run** `npx vitest run tests/scan/record.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `parseRecord`.** For speed, return `null` before `JSON.parse` when the line contains neither `"type":"user"` nor `"type":"assistant"`. Check whether the real files write a space after the colon; accept both spellings.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: tolerant transcript record parser`.

### Task 3: Scanning transcripts into per-day totals

**Files:**
- Create: `src/scan/files.ts`, `src/scan/accumulate.ts`, `src/scan/scan.ts`
- Test: `tests/scan/accumulate.test.ts`, `tests/scan/scan.test.ts`, `tests/fixtures/claude-home/projects/**` (two projects, one session with a `subagents/` file, one file with an mtime before the year)

**Interfaces:**
- Consumes: `parseRecord`, `ParsedRecord`, `Usage` (Task 2); `dayKey`, `localHour` (Task 1).
- Produces:

```ts
export interface TranscriptDay { messages: number; prompts: number; tokens: number; sessions: Set<string> }
export interface TranscriptStats {
  days: Map<string, TranscriptDay>;      // only days inside the year
  sessions: number;                       // distinct non-sidechain sessionIds in the year
  hours: number[];                        // 24 local-hour prompt counts
  models: Map<string, number>;            // raw model id → replies (deduped by msgId)
  tools: Map<string, number>;             // raw tool name → calls (incl. subagents, deduped by tool_use id)
  projects: Map<string, number>;          // project name → prompts (Task 5's projectName decides the name)
  usage: Usage;                           // deduped by msgId
}
export class Accumulator { constructor(o: { year: number; timeZone?: string; projectName: (cwd: string) => string | null }); add(r: ParsedRecord): void; result(): TranscriptStats }
export function listTranscriptFiles(projectsDir: string, notBefore: Date): Promise<string[]>;  // *.jsonl recursively, mtime >= notBefore
export function scanTranscripts(projectsDir: string, o: { year: number; timeZone?: string; projectName: (cwd: string) => string | null }): Promise<TranscriptStats>;
```

- [ ] **Step 1: Write the failing accumulator tests.**
  - Two assistant records with the same `msgId` give 1 model reply and the usage counted once, but **2 messages**.
  - Two records holding the same `tool_use` id count as 1 tool call.
  - A sidechain assistant record adds tools and tokens but no message and no session.
  - A prompt at `2026-03-01T20:10Z` in `Asia/Ulaanbaatar` goes to `hours[4]` and day `2026-03-02`.
  - A record from 2025 or 2027 is ignored entirely.
  - A day's `tokens` is the sum of `input + output + cacheRead + cacheWrite` from deduped replies.
- [ ] **Step 2: Write the failing scan tests** against `tests/fixtures/claude-home/projects`. Assert exact totals for the fixture, then: a file with mtime set (via `utimes`) before Jan 1 of the year is not read; a file containing one 5 MB line followed by a valid prompt still counts the prompt; a missing `projectsDir` resolves to empty stats instead of throwing.
- [ ] **Step 3: Run** `npx vitest run tests/scan`. Expected: FAIL.
- [ ] **Step 4: Implement.** Stream with `readline` over `createReadStream`. Process up to 8 files concurrently (simple promise pool) into one shared `Accumulator`.
- [ ] **Step 5: Run** `npx vitest run tests/scan`. Expected: PASS.
- [ ] **Step 6: Measure on real data.** Run `node --experimental-strip-types -e "…scanTranscripts(home+'/.claude/projects',{year:2026,projectName:()=>null}).then(s=>console.log(s.sessions,[...s.days.values()].reduce((a,d)=>a+d.messages,0)))"` with `time`. Expected: about 235 sessions and about 134,600 messages (Badral's main-thread records since mid-October). Record the wall time in the commit message. If it's over 20 s, add the `"type"` byte prefilter before `toString` (read in chunks and split on `\n` manually) and measure again. Report the final number honestly.
- [ ] **Step 7: Commit** `feat: stream transcripts into per-day totals`.

### Task 4: stats-cache reader

**Files:**
- Create: `src/scan/cache.ts`
- Test: `tests/scan/cache.test.ts`, `tests/fixtures/stats-cache.json` (trimmed copy of the real shape)

**Interfaces:**
- Produces:

```ts
export interface CacheDay { messages: number; sessions: number; tokens: number | null }   // tokens null when dailyModelTokens lacks the day
export function readStatsCache(path: string): Promise<Map<string, CacheDay>>;            // empty map if missing or unreadable
```

- [ ] **Step 1: Write the failing tests.** The fixture maps `dailyActivity` to `messages`/`sessions` and sums `dailyModelTokens[].tokensByModel` into `tokens`. A day in `dailyActivity` but not in `dailyModelTokens` gets `tokens: null`. A missing file, invalid JSON, or `dailyActivity` that isn't an array → empty map. Entries with non-numeric counts are skipped.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: read the stats cache as a fallback`.

### Task 5: Merging into `WrappedStats`

**Files:**
- Create: `src/shared/types.ts`, `src/stats/build.ts`, `src/stats/names.ts`
- Test: `tests/stats/build.test.ts`, `tests/stats/names.test.ts`

**Interfaces:**
- Consumes: `TranscriptStats` (Task 3); `CacheDay` (Task 4); day helpers (Task 1).
- Produces (`src/shared/types.ts`, no Node imports):

```ts
export interface WrappedStats {
  year: number;
  since: string;                 // first day with any data in the year
  detailFrom: string | null;     // first transcript day (prompts, hours, models, tools, projects)
  tokensFrom: string | null;     // first day with token data
  messages: number; sessions: number; prompts: number;
  activeDays: number; longestStreak: number;
  busiestDay: { date: string; messages: number };
  weeks: number[];               // 53 values: 0 = no data, 1..3 = activity tertile
  hours: number[];               // 24
  models: { name: string; share: number }[];   // ≤ 4, integer percent, sums to ≤ 100
  tools: { name: string; count: number }[];    // ≤ 5
  projects: { name: string; prompts: number }[]; // ≤ 5; [] when hidden
  tokens: number;
}
```

  - `buildStats(t: TranscriptStats, cache: Map<string, CacheDay>, o: { year: number; hideProjects: boolean }): WrappedStats | null` returns null when no day has messages.
  - `friendlyModel(id: string): string | null`
  - `friendlyTool(name: string): string | null` (null = excluded)
  - `projectName(cwd: string, home: string): string | null`
- [ ] **Step 1: Write the failing name tests.**

```ts
expect(friendlyModel('claude-opus-5-5')).toBe('Opus 5.5');
expect(friendlyModel('claude-haiku-4-5-20251001')).toBe('Haiku 4.5');
expect(friendlyModel('claude-sonnet-5')).toBe('Sonnet 5');
expect(friendlyModel('claude-fable-5-2')).toBe('Fable 5.2');
expect(friendlyModel('some-new-model')).toBe('some-new-model');
expect(friendlyTool('Bash')).toBe('Bash');
expect(friendlyTool('mcp__claude-in-chrome__computer')).toBe('Claude in Chrome');
expect(friendlyTool('mcp__Claude_Browser__browser_batch')).toBe('Claude Browser');
expect(friendlyTool('mcp__plugin_small-business_shopify__graphql_query')).toBe('Shopify');
expect(friendlyTool('mcp__ccd_turn__wrap_up')).toBeNull();     // desktop-app bookkeeping
expect(friendlyTool('SubagentHandback')).toBeNull();
expect(projectName('/Users/b/projects/work/mobile_app', '/Users/b')).toBe('mobile_app');
expect(projectName('C:\\Users\\b\\code\\Тулга 🚀', 'C:\\Users\\b')).toBe('Тулга 🚀');
expect(projectName('/Users/b', '/Users/b')).toBeNull();
expect(projectName('/Users/b/Library/Application Support/Claude/scratch-workspaces/x/y', '/Users/b')).toBeNull();
```

- [ ] **Step 2: Write the failing build tests.** Use a hand-built `TranscriptStats` covering Oct 15 – Oct 20 and a cache covering Feb 13 – Aug 31, with a gap in September:
  - `messages` = transcript messages on transcript days plus cache messages on cache-only days. On a day present in both, the transcript wins and the cache is not added.
  - `since` = `'2026-02-13'`, `detailFrom` = `'2026-10-15'`; `tokensFrom` = the first cache day with non-null tokens.
  - A streak across the September gap is not bridged: three days before the gap and two after give `longestStreak` 3.
  - `weeks` has length 53, with 0 for the gap weeks.
  - Model shares are rounded down, sum to at most 100, and are sorted descending. Tools are merged by friendly name, with excluded tools dropped.
  - `hideProjects: true` → `projects: []`.
  - All-zero input → `null`.
- [ ] **Step 3: Run.** Expected: FAIL. **Step 4: Implement.** **Step 5: Run.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: merge transcripts and cache into WrappedStats`.

### Task 6: Payload and link

**Files:**
- Create: `src/shared/payload.ts`, `src/link.ts`
- Test: `tests/shared/payload.test.ts`, `tests/link.test.ts`

**Interfaces:**
- Consumes: `WrappedStats` (Task 5); day helpers (Task 1).
- Produces:

```ts
export const PAYLOAD_VERSION = 1;
export const SITE_ORIGIN = 'https://ccwrapped.badral.dev';
export const URL_BUDGET = 400;
export class PayloadError extends Error {}
export function pack(s: WrappedStats): unknown[];          // positional array, first element = PAYLOAD_VERSION, dates as day-of-year
export function unpack(a: unknown): WrappedStats;          // throws PayloadError on wrong version/shape
export function toBase64Url(b: Uint8Array): string;
export function fromBase64Url(s: string): Uint8Array;      // throws PayloadError on bad chars
export const DROP_ORDER: readonly string[];                // ['weeks','tools>3','projects>3','projectNames12']
export function fitToBudget(s: WrappedStats, toUrl: (s: WrappedStats) => string): { url: string; stats: WrappedStats; dropped: string[] };
// src/link.ts (Node)
export function buildLink(s: WrappedStats): { url: string; stats: WrappedStats; dropped: string[] };  // deflateRawSync(JSON.stringify(pack(s)))
```

- [ ] **Step 1: Write the failing tests.**
  - `unpack(pack(s))` deep-equals `s`, including Cyrillic and emoji project names.
  - `unpack` throws `PayloadError` on version 2, a non-array, or arrays that are too short.
  - Base64url round-trips all 256 byte values, uses no `+`, `/` or `=`, and throws on `!`.
  - `buildLink(heavyStats)` → `url.length <= 400` and starts with `SITE_ORIGIN + '/#'`. `heavyStats` has 5 projects with 40-character names, 5 tools, 4 models, a full `weeks` array and 9-digit counts.
  - An oversized input drops items in `DROP_ORDER` order and reports them in `dropped`.
  - A typical input has `dropped` equal to `[]`.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement** (pack `weeks` as one base-4 string, `hours` as an integer array). **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: compact payload and link under 400 chars`.

### Task 7: Personality and slide selection (shared)

**Files:**
- Create: `src/shared/personality.ts`, `src/shared/slides.ts`
- Test: `tests/shared/personality.test.ts`, `tests/shared/slides.test.ts`

**Interfaces:**
- Consumes: `WrappedStats`.
- Produces:

```ts
export function personality(s: WrappedStats): { adjective: string; noun: string };
export type SlideId = 'intro'|'messages'|'streak'|'hours'|'models'|'tools'|'projects'|'tokens'|'personality'|'outro';
export function planSlides(s: WrappedStats, o: { hideProjects: boolean }): SlideId[];
```

- [ ] **Step 1: Write the failing tests.**
  - Adjectives by the 3-hour window holding the most prompts: 0–5 → "Night-Shift", 5–9 → "Early-Bird", 9–18 → "Nine-to-Five", 18–24 → "After-Hours".
  - Nouns by the largest share among tool groups: Bash → "Operator"; Edit/Write/MultiEdit/NotebookEdit → "Architect"; Agent/Task → "Conductor"; Read/Grep/Glob → "Detective"; any browser tool → "Tester"; no tools → "Explorer".
  - The same stats always give the same label.
  - `planSlides`: full stats give all 10 in spec §5 order. `activeDays < 3` drops `'streak'`; `models: []` drops `'models'`; a tools total under 5 drops `'tools'`; `hideProjects` or fewer than 2 projects drops `'projects'`. `'intro'`, `'messages'`, `'hours'`, `'tokens'`, `'personality'` and `'outro'` always stay.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: personality label and slide selection`.

### Task 8: CLI (args, QR, summary, run)

**Files:**
- Create: `src/args.ts`, `src/qr.ts`, `src/summary.ts`, `src/app.ts`, `src/cli.ts`, `src/ui/spinner.ts` (copy from ghflex)
- Test: `tests/args.test.ts`, `tests/qr.test.ts`, `tests/summary.test.ts`, `tests/app.test.ts`

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `parseCliArgs(argv: string[]): { year?: number; hideProjects: boolean; open: boolean; json: boolean; qr: boolean; help: boolean; version: boolean }` throws `UsageError`
  - `renderQr(text: string): string`
  - `summaryLines(s: WrappedStats): string[]`
  - `run(argv: string[], deps: AppDeps): Promise<number>` with `AppDeps = { stdout; stderr; env; home: string; now: () => Date; timeZone?: string; openUrl: (u: string) => Promise<void> }`

- [ ] **Step 1: Write the failing tests.**
  - Args: `--year 2025` → 2025; `--year 25` and `--year abc` → `UsageError`; `--no-qr` → `qr: false`; an unknown flag → `UsageError`.
  - QR: for a 400-character URL, every line of `renderQr` is ≤ 80 visible columns after stripping ANSI. The output uses only `▀▄█ ` plus ANSI codes that force a white background and black foreground (works on light and dark terminals). Error correction level `L`, quiet zone 2 modules.
  - Summary for the Task 5 fixture equals exactly:

```
ccwrapped · 2026 (since Feb 13)
186,336 messages · 235 sessions · 24-day streak
Peak hour 4 am · Opus 5.5 · Bash ×20,660
```

    Use the fixture's own numbers: the test builds a `WrappedStats` with those values.
  - `run` against `tests/fixtures/claude-home`: exit 0; stdout contains the summary, a line starting `https://ccwrapped.badral.dev/#`, and the QR. `--json` prints `JSON.parse`-able stats and no URL. `--open` calls `openUrl` once. `--no-qr` prints no `▀`.
  - When the payload builder dropped items, a dim note names them.
  - Missing config dir → exit 1, and stderr is exactly `No Claude Code history found in <dir>. Use Claude Code for a bit, then run this again.`
  - A year with no data → exit 1, with stderr `No Claude Code activity in <year>.`
  - The text `Unofficial. Not affiliated with Anthropic.` appears in `--help`.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** `cli.ts` wires the real deps (`os.homedir()`, `open` via `child_process` `open`/`xdg-open`/`start`). The spinner goes to stderr only when it's a TTY. **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Smoke on real data:** `npm run build && node dist/cli.js`. Expected: Badral's summary, a URL ≤ 400 characters, and a QR code that scans with an iPhone camera (ask Badral to scan; until the site exists the page can 404). Record the wall time.
- [ ] **Step 6: Commit** `feat: ccwrapped CLI with link and terminal QR`.

### Task 9: Site scaffold, decoding and landing page

**Files:**
- Create: `site/package.json` (private; `vite`, `mediabunny`), `site/vite.config.ts` (alias `@shared` → `../src/shared`), `site/index.html`, `site/src/main.ts`, `site/src/decode.ts`, `site/src/landing.ts`, `site/src/style.css`, `site/public/` (favicon, demo video added in Task 14)
- Test: `site/tests/decode.test.ts`

**Interfaces:**
- Consumes: `unpack`, `fromBase64Url`, `PayloadError` (Task 6).
- Produces: `decodeFragment(hash: string): Promise<WrappedStats>` (uses `DecompressionStream('deflate-raw')`; throws `PayloadError` for anything bad); `showLanding(root: HTMLElement, reason: 'none' | 'broken'): void`.

- [ ] **Step 1: Write the failing tests** (Node 22 has `DecompressionStream`). A hash made by `buildLink` decodes to the same stats. `''`, `'#'`, `'#abc'`, a valid link cut in half, and a version-2 payload all reject with `PayloadError`.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** `main.ts`: no hash → `showLanding('none')`; decode failure → `showLanding('broken')` ("This link looks cut off. Run `npx ccwrapped` to get a fresh one."); success → the player (Task 12; until then a `<pre>` of the stats). The landing page shows the command, a copy button, a short "what's counted / privacy" blurb and the unofficial line. **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Verify in the browser:** `cd site && npx vite`, open `/#<payload from node dist/cli.js>` and `/`. Expected: stats shown; landing shown.
- [ ] **Step 6: Commit** `feat: site scaffold with fragment decoding and landing`.

### Task 10: Visual direction (owner gate)

**Files:**
- Create: `site/src/render/theme.ts`, `site/public/fonts/<font>.woff2` + `OFL.txt`, `docs/mockups/` (3 PNGs)

**Interfaces:**
- Produces: `type ThemeName = 'a' | 'b' | 'c'` (rename to the chosen names); `THEMES: Record<ThemeName, { bg: string[]; fg: string; accent: string; muted: string }>` (`bg` cycles per slide); `FONT_FAMILY: string`; `loadFont(): Promise<void>`.

- [ ] **Step 1:** Pick one OFL display typeface with heavy weights and tabular figures that covers Latin and Cyrillic. Draft 3 original palettes, each with 4–5 slide colors, avoiding Spotify Wrapped's look and Anthropic's brand colors.
- [ ] **Step 2:** Render the `messages`, `hours` and `outro` slides at 1080×1920 for one palette, as static PNGs in `docs/mockups/`, using Badral's real numbers.
- [ ] **Step 3: Gate.** Show the mockups to Badral and stop until he approves or asks for changes. Record the decision in the commit message.
- [ ] **Step 4: Commit** `design: ccwrapped visual direction`.

### Task 11: Slide layouts as draw operations

**Files:**
- Create: `site/src/render/ops.ts`, `site/src/render/timeline.ts`, `site/src/render/slides/{intro,messages,streak,hours,models,tools,projects,tokens,personality,outro}.ts`, `site/src/render/slides/index.ts`
- Test: `site/tests/slides.test.ts`, `site/tests/timeline.test.ts`

**Interfaces:**
- Consumes: `WrappedStats`, `SlideId`, `planSlides`, `personality` (Task 7); theme (Task 10).
- Produces:

```ts
export type DrawOp =
  | { op: 'rect'; x: number; y: number; w: number; h: number; fill: string; radius?: number }
  | { op: 'text'; x: number; y: number; text: string; size: number; weight: number; fill: string; align: 'left'|'center'|'right'; alpha?: number };
export type Measure = (text: string, size: number, weight: number) => number;
export interface SlideCtx { stats: WrappedStats; theme: ThemeName; index: number; hideProjects: boolean; measure: Measure }
export type SlideLayout = (c: SlideCtx, t: number /* 0..1 within slide */) => DrawOp[];
export const LAYOUTS: Record<SlideId, SlideLayout>;
export function paint(ctx: CanvasRenderingContext2D, ops: DrawOp[]): void;
export const SLIDE_SECONDS: Record<SlideId, number>;  // intro 2.5, outro 4, others 3
export function timeline(ids: SlideId[]): { total: number; at(sec: number): { id: SlideId; index: number; t: number } };
```

- [ ] **Step 1: Write the failing tests** with a fake `Measure` (`text.length * size * 0.6`).
  - For every slide, at `t` in `{0, 0.5, 1}` and for both full stats and minimal stats (1 session, 1 day), every text op lies within `x ∈ [60, 1020]` and `y ∈ [250, 1580]`. That means a box from `y - size` to `y`, and its measured width within the x bounds.
  - At `t = 1`, `messages` contains the formatted number (e.g. `186,336`) and the word `messages`, and never the word `prompts` as the headline.
  - The intro shows `since Feb 13` when `since ≠ Jan 1`.
  - A slide whose metric starts after `since` shows `from Oct 15`.
  - The outro contains `npx ccwrapped`, `ccwrapped.badral.dev`, and `N of 52 weeks tracked` when some weeks are 0.
  - `projects` with a 60-character Cyrillic name stays in bounds.
  - With `hideProjects`, no op text equals a project name in any slide, outro included.
  - Timeline: the total for full stats is between 20 and 32 s; `at(0)` is intro with `t = 0`; `at(total - 0.001)` is the outro.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the layouts, following the approved mockups. The motion (count-ups, growing bars, slide-ins) is a function of `t` only, with no clock and no randomness, so export frames are reproducible.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: slide layouts as pure draw operations`.

### Task 12: Player

**Files:**
- Create: `site/src/player.ts`, `site/src/controls.ts`
- Modify: `site/src/main.ts`

**Interfaces:**
- Consumes: `LAYOUTS`, `paint`, `timeline`, `planSlides`, `loadFont`, `THEMES`.
- Produces: `startPlayer(root: HTMLElement, stats: WrappedStats): void`; `export function navTarget(x: number, width: number): 'back' | 'next'` (left third = back).

- [ ] **Step 1: Write the failing test** `navTarget(100, 390)` → `'back'`, `navTarget(300, 390)` → `'next'` (in `site/tests/controls.test.ts`).
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.**
  - A full-viewport 9:16 canvas, letterboxed and scaled with `devicePixelRatio`, drawn with `requestAnimationFrame`.
  - Instagram-style progress segments at the top (outside the frame's export area: drawn as DOM, not on the canvas).
  - Tap left/right, hold to pause, a theme switcher, and a "Hide project names" toggle, on by default when `stats.projects.length > 0`.
  - On the last slide: a "Save video" button that calls Task 13 and a "Replay" button.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Verify in the browser at mobile size (375×812):** play through; check that taps navigate, the toggle removes names live, and there are no console errors. Take a screenshot as proof.
- [ ] **Step 6: Commit** `feat: tap-through story player`.

### Task 13: Video export and share

**Files:**
- Create: `site/src/export/pick.ts`, `site/src/export/webcodecs.ts`, `site/src/export/recorder.ts`, `site/src/export/png.ts`, `site/src/export/deliver.ts`
- Test: `site/tests/export.test.ts`

**Interfaces:**
- Consumes: `LAYOUTS`, `paint`, `timeline`.
- Produces:
  - `pickExportPath(caps: { webcodecsAvc: boolean; mediaRecorderTypes: string[] }): 'webcodecs' | 'recorder' | 'png'`
  - `renderVideo(stats, opts: { theme; hideProjects; onProgress: (p: number) => void }): Promise<File>` (`ccwrapped-<year>.mp4`, or `.webm`/`.png` on fallback)
  - `deliver(file: File): Promise<'shared' | 'downloaded'>`
  - `frameTimes(total: number, fps: number): number[]`

- [ ] **Step 1: Write the failing tests.**
  - `pickExportPath`: AVC → `'webcodecs'`; no AVC but `['video/mp4']` → `'recorder'`; neither → `'png'`.
  - `frameTimes(2, 30)` has length 60, starts at 0, and is strictly increasing.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - WebCodecs path: an offscreen 1080×1920 canvas and `mediabunny` (`Output` + `Mp4OutputFormat` + `BufferTarget` + `CanvasSource` with `avc`, about 8 Mbps), rendering frames as fast as encoding allows.
  - Recorder path: real-time `captureStream(30)`.
  - PNG path: the outro at `t = 1`.
  - `deliver`: when `navigator.canShare?.({ files: [file] })` is true, call `navigator.share`; otherwise download through an `<a download>`.
  - A progress bar appears in the player during export.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Verify on desktop Chrome:** export with a real payload. Expected: an MP4 of about 25–30 s at 1080×1920 that plays in QuickTime. Check with `ffprobe`: `width=1080 height=1920`, `codec_name=h264`, frame rate 30.
- [ ] **Step 6: Verify on iPhone (Badral):** after a preview deploy (Task 14, Step 2), he scans the QR, taps Save video, gets the share sheet with "Save Video", and the clip plays in Photos and posts to a story. Note the export time, then commit.
- [ ] **Step 7: Commit** `feat: in-browser MP4 export with share sheet`.

### Task 14: Deploy, README, AGENTS.md and release

**Files:**
- Create: `site/vercel.json` (static, `dist` output, security headers, `Cache-Control` for assets), `README.md`, `AGENTS.md`, `.github/workflows/release.yml` (copy from ghflex with the name changed), `demo/` (story MP4 and a GIF made from the export)

- [ ] **Step 1:** Write `README.md` following ghflex's structure:
  - tagline, demo, `npx ccwrapped`, and "Or let your AI do it"
  - options table
  - "What's counted": the message rule from Global Constraints, the cache fallback, coverage labels, and subagents
  - the honest limits: this machine only, Claude Code only, deleted history
  - privacy: what's in the link, and the fact that a fragment never reaches the server
  - the unofficial notice, and MIT

  Write `AGENTS.md`: check Node 22, run `npx ccwrapped`, help scan the QR, and never upload `~/.claude` anywhere.
- [ ] **Step 2: Deploy a preview.** `cd site && vercel` (Badral logs in if needed; never paste tokens into chat). Expected: a preview URL that plays a real payload.
- [ ] **Step 3: Production and domain.** `vercel --prod`, then `vercel domains add ccwrapped.badral.dev`. The Cloudflare CNAME to `cname.vercel-dns.com`, DNS only, already exists (verified 2026-12-10). Expected: `curl -sI https://ccwrapped.badral.dev` gives 200 with a valid certificate.
- [ ] **Step 4: End to end:** `npm run build && node dist/cli.js`, scan, play, save, post a test story (Badral).
- [ ] **Step 5: Commit** `docs: README, AGENTS.md, release workflow and demo`. Publishing to npm and creating `Sezos/ccwrapped` on GitHub happen only when Badral says so.

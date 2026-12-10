# ccwrapped: design

**Status:** approved by owner 2026-12-10 (builder check done)
**Date:** 2026-12-10
**Owner:** Badral (GitHub: `Sezos`), who also made [ghflex](https://github.com/Sezos/ghflex)

## 1. What this is and why

ghflex turns your GitHub into one screenshot-able card. **ccwrapped** does the same kind of thing for Claude Code, in the style of a year-end "Wrapped": your year with Claude Code as a short, bold, animated **video** you can post to an Instagram story.

It's a **public open-source project**, like ghflex. Strangers run one command on their own machine and get their own video. It also adds to Badral's public portfolio and launches in Wrapped season (December).

### How it works, end to end

1. The user runs `npx ccwrapped` on the computer where they use Claude Code.
2. The CLI reads Claude Code's local files (`~/.claude`) and computes a small stats summary. **No prompt text, code or file contents ever leave the machine.** Only aggregate numbers and, optionally, project folder names.
3. The CLI prints the summary, a **link** and a **QR code** in the terminal. The stats are packed into the link's `#fragment`. Browsers never send the fragment to the server, so the site stores and sees nothing.
4. The user scans the QR with their phone. **ccwrapped.badral.dev** plays their Wrapped full-screen: a sequence of animated slides that you tap to skip, like Instagram stories.
5. At the end, a **Save video** button renders the sequence to a 1080×1920 MP4 in the browser and hands it to the phone's share sheet ("Save Video" to Photos, or straight to Instagram). The user posts it to their story.

The same link works on a desktop browser (download the MP4 instead of the share sheet), and the user can send it to a friend to show off.

### What success looks like

A stranger sees someone's ccwrapped story, runs `npx ccwrapped`, and has the video saved to their phone in **under two minutes**, then posts it. The outro slide shows `npx ccwrapped` so every posted video advertises the tool.

## 2. Goals

1. **One command, no install, no login:** `npx ccwrapped` (Node 22+), on macOS, Linux and Windows.
2. **A Wrapped-style slide sequence** (section 5) built from the user's real data, 20–30 seconds long.
3. **Phone-first player site** at `ccwrapped.badral.dev`: static files only, no backend, no database, no analytics that see stats.
4. **Video export in the browser:** 1080×1920 MP4 (H.264), saved to the phone through the share sheet.
5. **Privacy controls:** project names can be hidden in the CLI (`--hide-projects`, which leaves them out of the link entirely) and on the site (a toggle before saving).
6. **A repo page that sells it,** the same as ghflex: a demo video or GIF, one-line install, an `AGENTS.md` "let your AI set it up" file, CI, and npm trusted publishing.

## 3. Non-goals

- No other agents (Codex, Cursor, Copilot) in v1. Claude Code only.
- No claude.ai chat history. It isn't on disk, and importing the data-export zip is out of scope for v1.
- No accounts, server-side storage, leaderboards or comparisons between users.
- No music in the video. Instagram lets people add music themselves, and licensed audio is a legal mess. *(Claude's call)*
- No dollar-cost slide. Pricing differs by plan and over time, so a cost number would overclaim. Tokens are shown instead. *(Claude's call)*
- No terminal-only card like ghflex's in v1. The terminal shows a plain summary and the QR code.

## 4. Anti-goals (failure even if it "works")

- **Leaking anything private.** Prompt text, file paths, code or transcripts must never leave the machine. Project names leave only if the user hasn't hidden them. Full paths never do, only the last folder name.
- **Looking official.** It must not look like an Anthropic or Spotify product. Use original colors, type and motion, and never copy Spotify Wrapped's look. Don't use Anthropic's logo or the Claude starburst mark. The site footer and README say "Unofficial. Not affiliated with Anthropic or Spotify."
- **Numbers that overclaim or are visibly wrong.** Where history is incomplete, say so on the slide ("since Feb 13") instead of calling it "your 2026".
- **A QR code that won't scan.** A dense code from an overlong link fails on phone cameras, so there's a hard budget on the link length (section 6).
- **Save video that silently fails on iPhone.** iOS Safari is the main target. If the MP4 path fails, the user still gets something postable (section 7).
- **A heavy or fragile `npx` install.** No native modules and no bundled ffmpeg in the CLI. The video is made in the browser.

## 5. The slides

Every slide is 9:16. Content stays inside Instagram's safe zone: keep text out of the top 250 px and the bottom 340 px at 1080×1920. ghflex's story export already uses `STORY_SAFE_Y = 250` at the top. The default length is 2.5–3.5 s per slide, and tapping the right or left side of the screen moves forward or back, like Instagram stories.

Proposed sequence, with Badral's real 2026 numbers as examples:

| # | Slide | Example | Shown if |
|---|---|---|---|
| 1 | Intro: "2026 with Claude Code" plus the period covered | "since Feb 13" | always |
| 2 | The big number: **messages** exchanged with Claude over the whole period, with sessions beside it and prompts as a small secondary line marked with its own range (**Badral's decision**) | 51,689+ messages · 235 sessions · 11,649 prompts from Oct 15 | always |
| 3 | Active days, longest streak and busiest day | 24-day streak · Oct 28: 1,202 prompts | ≥ 3 active days |
| 4 | Peak hour, with a 24-hour bar chart and a playful label ("night owl" for 0–5, "early bird" for 5–9, and so on) | 4 am 🦉 | always |
| 5 | Your model: share of replies per model, top first | Opus 75% | ≥ 1 model |
| 6 | Top tools: top 5 by call count, Spotify "top songs" style | Bash × 20,660 | ≥ 5 tool calls |
| 7 | Top projects: top 5 by prompt count | mobile-app … | names not hidden and ≥ 2 projects |
| 8 | Tokens: total, including cache reads, with a comparison line ("≈ N copies of War and Peace") | 25.7 B tokens | always |
| 9 | Your Claude-code "personality": one label derived from the stats (rules in 5.2) | "The Night-Shift Architect" | always |
| 10 | Outro summary card: 4–5 headline stats on one screen, plus `npx ccwrapped` and `ccwrapped.badral.dev` | — | always |

Slides whose condition fails are skipped, so a brand-new user with 3 sessions gets a shorter video, not a row of zeros.

### 5.1 Look and feel

Original, bold, high-contrast: big numbers, flat color fields that change per slide, chunky type and kinetic motion (numbers counting up, bars growing, words sliding in). Pick one display face under a free license (OFL) and embed it, so text renders the same in the canvas and the video. Pick 2–3 palettes; the user can switch theme on the site, like ghflex's `--theme`. The exact visual design is left to the builder, with mockups shown to Badral before the slides are built.

### 5.2 Personality label

A small rule table maps stats to a two-part label: an adjective from the time pattern (night owl, early bird, 9-to-5, weekend warrior) and a noun from the top tool or tool mix (Bash-heavy is "Operator", Edit/Write-heavy is "Architect", Agent-heavy is "Conductor", Read/Grep-heavy is "Detective", Browser-heavy is "Tester"). The rules must be deterministic, so the same stats always give the same label. Exact thresholds are the builder's call.

## 6. CLI: reading the data

### 6.1 Where the data is

- The config dir is `$CLAUDE_CONFIG_DIR` if set, else `~/.claude` (on Windows, `%USERPROFILE%\.claude`).
- **Transcripts:** `<config>/projects/<encoded-cwd>/<sessionId>.jsonl`, one JSON record per line. Subagent transcripts live under `<encoded-cwd>/<sessionId>/subagents/*.jsonl` (2,100 of Badral's 2,347 files).
- **Stats cache:** `<config>/stats-cache.json`. It holds `dailyActivity[] {date, messageCount, sessionCount, toolCallCount}`, `dailyModelTokens[] {date, tokensByModel}`, `modelUsage`, `hourCounts`, `firstSessionDate`, `longestSession` and `totalSessions`. On Badral's machine it covers from 2026-02-13 but stopped updating on 2026-08-31, so it may be stale and must be treated as a fallback only.

**The transcript format is undocumented and changes between Claude Code versions.** The parser must be tolerant: skip lines that don't parse or don't match, never crash on unknown record types, and cover several real-world shapes with fixture tests.

### 6.2 Counting rules (from a survey of real transcripts)

- **Records:** `type` is `user`, `assistant`, `system`, `attachment` or many internal types (`api-request`, `queue-operation`, …). Ignore everything but `user` and `assistant`.
- **Timestamp:** ISO `timestamp` in UTC. Convert to the machine's local timezone for hours and days.
- **Prompt (a human message):** `type: "user"`, `isSidechain` false, `isMeta` not true, and the content is a string or contains a `text` block. Records whose content is only `tool_result` blocks are not prompts. Compact summaries (`isCompactSummary`) are not prompts.
- **Assistant reply:** `type: "assistant"`. One API message is split across several records, so **dedupe by `message.id`**. Read `message.model` for the model mix and `message.usage` (`input_tokens`, `output_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens`) for tokens.
- **Subagents:** count their replies, tool calls and tokens (that's real work Claude did), but not their prompts, which Claude wrote, not the human. Do not count subagent files as sessions.
- **Tool calls:** `tool_use` blocks in assistant content, by `name`. Group MCP tools as `mcp__<server>__<tool>` → shown as `<server>`, with a friendlier name where obvious.
- **Message (the headline number):** it has to mean the same thing on transcript days and on cache-only days, because slide 2 sums both. The cache's `messageCount` counts every message, not just prompts: human turns, assistant turns and tool results. For example, Badral's cache has 658 messages on a day with 4 sessions. For transcript days, count main-thread (non-sidechain) `user` and `assistant` records the way Claude Code's own stats do. The builder should confirm that definition against a machine where cache and transcripts overlap, or against Claude Code's `/stats` output, and say in the README how it's counted. Never label this number "prompts".
- **Session:** the distinct `sessionId` of non-sidechain records. The cache's `sessionCount` can read 0 on a day with messages (sessions are credited to the day they started), so active days come from messages, not sessions.
- **Project:** the last folder name of the record's `cwd`. Exclude the Claude desktop app's scratch workspaces (paths under `Library/Application Support/Claude/scratch-workspaces`) and the home directory itself.
- **Models:** strip date suffixes (`claude-haiku-4-5-20251001` → `Haiku 4.5`) and show friendly names. Unknown IDs are shown as-is with the `claude-` prefix dropped.

### 6.3 Period and incomplete history

- The default period is the **current calendar year** in local time. `--year <yyyy>` picks another.
- Claude Code deletes old transcripts after a retention period (`cleanupPeriodDays`), so most users have only recent detail.
- **Merge rule:** for each day in the period, use transcript data if any transcript has records that day; otherwise use the stats cache's `dailyActivity` and `dailyModelTokens` for that day. Stats only the transcripts have (tools, projects, peak hour, models by reply) cover only transcript days. Slides with partial coverage say so ("from Oct 1").
- The intro slide's "since" date is the earliest day with any data in the period.
- **Gaps in the middle.** History can have holes. Badral's cache stops on Aug 31, his transcripts start around Oct 15, and his cache's token data only starts on May 5. *(Claude's call)*
  - The payload carries **per-metric coverage**: a 53-week "has data" bitmap for activity, plus the first and last covered day for each transcript-only metric (tools, projects, hours, models, tokens).
  - A slide whose metric covers less than the whole period shows its own range ("from Oct 15").
  - The outro shows "N of 52 weeks tracked" when coverage is incomplete. N comes from a separate weeks-tracked count (0–53) in the payload, so the line survives when the activity strip is dropped to fit the link.
  - Streaks are computed only from days with data. A hole ends a streak; it never bridges one.

### 6.4 CLI behavior

- Prints a short spinner while reading. Target: under 5 seconds for a heavy user (Badral's 6.7 GB of transcripts is the stress test). Stream files line by line, skip whole files whose mtime is before the period, and read files in parallel.
- Then prints a compact plain-text summary (5–6 lines), the link, and a QR code drawn with Unicode half-blocks.
- Flags: `--year <yyyy>`, `--hide-projects`, `--open` (open the link in the default browser), `--json` (print the stats payload and no link, for debugging and AGENTS.md), `--no-qr`.
- Sends nothing over the network, has no telemetry, and makes no update check.

## 7. The link and the player site

### 7.1 Payload

- Compact versioned JSON (`v: 1`) → deflate-raw → base64url → `https://ccwrapped.badral.dev/#<payload>`.
- **Budget: the whole URL ≤ 400 characters**, so the half-block QR code (about QR version 13, under 80 columns with the quiet zone) fits a default 80-column terminal. 900 characters would need about 109 columns. *(Claude's call, after the builder check)*
  - To fit: integers only, a positional array schema instead of keyed JSON, top-5 lists, 24 hour buckets packed as small quantized values, and the 53-week activity strip as 2 bits per week.
  - v1 field order: version, year, since, detailFrom, tokensFrom, messages, sessions, prompts, activeDays, longestStreak, busiest day, busiest-day messages, weeks strip, hours, models, tools, projects, tokens, weeks tracked. The site must keep decoding v1 links forever, because old `npx` caches keep producing them; a new layout takes a new version number.
  - If it's still over budget, drop optional fields in this fixed order: the activity strip, tools beyond 3, projects beyond 3, then project names truncated to 12 characters.
  - The CLI always prints the plain link too, and `--open` opens it, so a QR code that doesn't scan never blocks the user.
- The site validates the payload. A missing or broken payload shows a friendly "run `npx ccwrapped` to get your link" page. A payload from a newer ccwrapped says so and asks the visitor to reload or try again later; a browser without `DecompressionStream('deflate-raw')` is told it's too old (iOS 16.4+ or a current browser).

### 7.2 Site

- A static site deployed on Vercel at `ccwrapped.badral.dev`, a subdomain of Badral's Cloudflare-managed domain: a CNAME to Vercel with the Cloudflare proxy off. *(Claude's call: a personal project.)*
- The landing page (no fragment) explains the tool, shows a demo video, and gives the `npx ccwrapped` command.
- **The player draws everything on a `<canvas>`**, not with HTML/CSS. One drawing function per slide takes `(stats, t)`. The live preview and the video export then share the same code path and stay pixel-identical, and the export can render frames faster than real time.
- No third-party scripts. Privacy-respecting page-view counting is allowed only if it can never see the fragment; plain Vercel Web Analytics is acceptable. *(Claude's call)*

### 7.3 Video export

- Render each frame at 1080×1920 and 30 fps into an MP4 (H.264) with WebCodecs `VideoEncoder` and an MP4 muxer library. iOS Safari 16.4+ and current Chrome and Android support this.
- **Fallback 1:** `MediaRecorder` on the canvas stream, real-time, in whatever MP4 or WebM the browser offers.
- **Fallback 2:** save the outro summary card as a PNG.
- **Delivery:** on phones, `navigator.share({ files: [mp4] })` opens the share sheet, with Save Video and Instagram as options. On desktop or when sharing is unsupported, download the file directly.
- Show progress while exporting. Target: under 15 seconds on a recent iPhone.
- The "hide project names" toggle sits right above the Save button and is on by default when the payload has project names. *(Claude's call: posting client names by accident is the most likely privacy mistake.)*

## 8. Repo and release

- A new repo, `Sezos/ccwrapped`, with the same tooling as ghflex: TypeScript, Node 22+, Biome, Vitest, `tsc` build, GitHub Actions CI, and npm trusted publishing.
- Layout: one repo with two parts, `cli/` (the npm package) and `site/` (the Vercel static site). Both import a shared `payload` module for encoding, decoding and the schema, so they can't drift.
- README: a demo video or GIF, `npx ccwrapped`, "Or let your AI do it" pointing at `AGENTS.md`, options, what's counted and the honest limits (as in ghflex's AI-meter section), privacy, and the unofficial notice.
- Tests: the parser against fixture transcripts covering old and new shapes, subagents, tool-result-only user records, duplicate message IDs, garbage lines, and the stats-cache merge. Also payload round-trip and size-budget tests, and personality-rule tests.

## 9. Approaches considered

How the video reaches the user's phone:

| | Approach | Trade-off |
|---|---|---|
| A | The CLI renders the MP4 locally | Simple flow, but the user has to AirDrop the file to their phone, and `npx` needs a video encoder (ffmpeg or native modules), which is a heavy, fragile install |
| **B ✔** | **The CLI prints a link and QR code; the site plays the Wrapped and exports the MP4 on the phone** | More to build (site plus in-browser encoding), but the most Wrapped-like experience: no file transfer, a shareable link, a light CLI, and the website comes with it |
| C | Upload stats to a server that renders the video | Easiest on old phones, but needs a backend and receives users' data, which breaks the privacy promise |

**Badral picked B.**

## 10. Left to the builder

- Visual design: palettes, typeface, motion. Show mockups to Badral before building the slides.
- The exact per-slide timing and transitions.
- Personality-label thresholds and the token comparison line.
- The QR library (pure JS, no native deps) and the MP4 muxer library.
- How the site is built (framework or plain TS with Vite), as long as the output is static and the canvas renderer is shared by preview and export.

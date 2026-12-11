<div align="center">

# ccwrapped

Your year with Claude Code, as a story you can post. Messages, streaks, your busiest hour, and what you built.

[![npm](https://img.shields.io/npm/v/@badralz/ccwrapped?color=cb3837)](https://www.npmjs.com/package/@badralz/ccwrapped)
[![npm downloads](https://img.shields.io/npm/dm/@badralz/ccwrapped?color=cb3837)](https://www.npmjs.com/package/@badralz/ccwrapped)
[![ci](https://github.com/Sezos/ccwrapped/actions/workflows/ci.yml/badge.svg)](https://github.com/Sezos/ccwrapped/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-4c1)](LICENSE)

<img src="https://raw.githubusercontent.com/Sezos/ccwrapped/main/demo/story.gif" alt="A ccwrapped story playing: intro, message count, streak, peak hour, top model and tools, and the summary card. The numbers are invented." width="300">

_Made with invented numbers. [Watch the full video](https://github.com/Sezos/ccwrapped/blob/main/demo/story.mp4)._

</div>

**Unofficial. Not affiliated with Anthropic or Spotify.**

## Try it in 5 seconds

```bash
npx @badralz/ccwrapped
```

It reads your Claude Code history on this machine and prints a summary, a link and a QR code. Scan the QR with your phone, watch your story, tap **Save video**, and post it. Needs Node 22 or newer.

```text
ccwrapped · 2026 (since Jan 14)
18,432 messages · 164 sessions · 12-day streak
Peak hour 3 pm · Opus 4.5 · Bash ×4,120

https://ccwrapped.badral.dev/#lY7LasMwEEV_pcz6psyMHra3hdLuCu2iC-OFgtXEJNjGVgj9-yKp_YAKaXEfc0a9QFk9xPzd1hqFeAunwugaiELUwYuC…

(a QR code for the link prints here)
```

_Example output with invented numbers; the link is shortened here._

## Or let your AI do it

Paste this into Claude Code, Cursor, or Codex:

```text
Set up ccwrapped for me: https://github.com/Sezos/ccwrapped/blob/main/AGENTS.md
```

[AGENTS.md](AGENTS.md) walks your AI through checking Node, running the command, and getting the link onto your phone. It's told never to upload your `~/.claude` folder.

## Post it

1. Run `npx @badralz/ccwrapped` on the computer where you use Claude Code.
2. Scan the QR code with your phone, or open the link there. Tap through the slides.
3. On the last slide tap **Save video**. It makes a 1080×1920 MP4 in your browser (about 30 seconds long), then a second tap opens the share sheet: pick **Save Video** or **Instagram**.
4. On a desktop browser the same button downloads the file instead.

The link also works if you send it to a friend. It's just your numbers, so they see your story.

## Options

| Usage                    | What it does                                           |
| ------------------------ | ------------------------------------------------------ |
| `npx @badralz/ccwrapped` | summary, a link and a QR code to open on your phone    |
| `--year <yyyy>`          | a year other than this one                             |
| `--hide-projects`        | leave project names out of the link                    |
| `--open`                 | open the link in your browser                          |
| `--json`                 | print your stats as JSON and exit (no link)            |
| `--no-qr`                | don't print the QR code (it only prints in a terminal) |
| `-h`, `--help`           | show the help                                          |
| `-v`, `--version`        | show the version                                       |

The history folder is `$CLAUDE_CONFIG_DIR` if it's set, otherwise `~/.claude` (`%USERPROFILE%\.claude` on Windows).

## What's counted

Everything is computed from Claude Code's local files, for the current calendar year in your local time zone (or the `--year` you pick).

- **Messages** is the big number. A message is any `user` or `assistant` record in a transcript that isn't from a subagent (`isSidechain` isn't true), with no de-duplication. That's the same thing Claude Code's own `stats-cache.json` counts as `messageCount`, so days from transcripts and days from the cache add up on one scale. It includes your prompts, Claude's replies and tool results, so it's much bigger than the number of things you typed.
- **Prompts** is the smaller number: messages you wrote yourself. Tool results, compact summaries, meta records and subagent traffic don't count. It carries its own date range, because it only exists where transcripts do.
- **Sessions** are the distinct session IDs in the main conversation. Subagent files are never counted as sessions.
- **Subagents.** What your subagents did counts as real work, so their tool calls and tokens are included. Their records aren't counted as messages, and their prompts (which Claude wrote) aren't counted as prompts.
- **Active days and streaks** come from days that have messages. A day with no data ends a streak and never bridges one.
- **Tokens** include cache reads and cache writes, so the total is large. There's no dollar figure, since prices differ by plan and over time.
- **Top tools** are counted from tool calls, with MCP tools grouped by server. **Top projects** (ranked by prompts) use the last folder name of the working directory, never the full path.
- **Peak hour** is counted from your prompts, the times you typed, not from all messages. Top projects are counted the same way.
- **Peak hour, models, tools, prompts and projects** come from transcripts, so they cover the days your transcripts cover.
- **The cache fallback.** Claude Code deletes old transcripts, but `stats-cache.json` may still hold daily totals for older days. For days with no transcript, ccwrapped uses those daily totals for messages, sessions, active days, streaks and tokens. It has no tools, hours or projects for those days.
- **Coverage labels.** Where a number covers less than the whole year, its slide says so, like "from Oct 15", and the summary card shows "N of 52 weeks tracked". The intro's "since" date is the earliest day with any data.
- **Personality.** One label, like "The Night-Shift Architect", from a fixed rule table: your hour pattern gives the adjective and your tool mix gives the noun. The same stats always give the same label.

## The honest limits

- **This machine only.** ccwrapped reads one computer's `~/.claude`. Work you did on another machine, or in a remote or cloud session, isn't in it. The numbers from two machines don't combine.
- **Claude Code only.** Not claude.ai chats, and not other AI tools. That history isn't on disk in a form this can read.
- **Deleted history is gone.** If Claude Code cleaned up old transcripts (`cleanupPeriodDays`) or you deleted them, that detail can't come back. At best the stats cache still has daily totals for those days, which is why some slides say "from Mon D".
- **The transcript format isn't documented** and changes between Claude Code versions. ccwrapped skips lines it doesn't understand, so a new format can undercount until it's updated.
- **Heavy users may lose the weeks strip.** The link has to stay under 400 characters so the QR code scans from a normal terminal. If your stats don't fit, ccwrapped drops detail in a fixed order: the weekly activity strip first, then tools beyond 3, then projects beyond 3, then it shortens project names to 12 characters. The terminal tells you what it trimmed.
- **It's a summary, not an audit.** Counts follow the rules above, not an official Anthropic number.

## Privacy

- **Nothing leaves your machine from the CLI.** ccwrapped makes no network calls, has no telemetry and doesn't check for updates. It only reads your files.
- **The link holds only aggregate counts**: messages, sessions, prompts, active days, streaks, hour-of-day totals, model shares, top tool counts, token totals, and optionally the folder names of your top projects. No prompt text, no code, no file contents, no full paths.
- **`--hide-projects` removes the project names** from the link entirely, so they can't leak even if someone sees the link. On the site, "Hide project names" (on by default) leaves them out of the video.
- **The data sits in the URL fragment** (the part after `#`). Browsers never send the fragment to a server, so the site never receives your stats. The site is static files, with no backend and no database.
- **The site makes no network calls with your data and has no analytics.** The video is made in your browser, and the site's Content Security Policy only allows requests to its own origin.
- **Anyone who has your link can read the numbers in it.** Treat it like the video you'd post, and use `--hide-projects` if your folder names are private.
- **Never upload `~/.claude`** to ccwrapped or to anything else. You never need to.

## Development

```bash
npm ci && npm test              # the CLI and the shared code
cd site && npm ci && npx vite   # the player site
```

The CLI is in `src/`, the site in `site/`, and the code both use (the link format, the slide timeline, the personality rules) in `src/shared/`. The site deploys from the repo root as static files: the root `vercel.json` installs and builds in `site/` and publishes `site/dist`, since the build imports `src/shared`.

## License

[MIT](LICENSE). Unofficial. Not affiliated with Anthropic or Spotify.

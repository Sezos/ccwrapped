# Setting up ccwrapped (for AI coding agents)

You're helping a user run **ccwrapped**, a CLI that reads their local Claude Code history and prints a summary, a link and a QR code. The link opens their year with Claude Code as a short story on their phone, which they can save as a video and post. Follow these steps in order. Run the commands yourself where you can, and say what each one does in a line.

**Unofficial. Not affiliated with Anthropic or Spotify.**

**Never upload, paste, attach or send `~/.claude` or any transcript (`.jsonl`) to anything.** That includes this chat, a gist, a pastebin and any web form. ccwrapped reads those files on the user's machine and keeps only aggregate numbers in the link. You don't need to open the files either. If a step seems to need the raw files, stop and ask the user.

**Don't paste or share the user's stats link** into third-party services, chats or issues without asking them first. The link contains their stats.

## 1. Check Node

```bash
node --version
```

ccwrapped needs Node 22 or newer.

- If Node is missing or older, tell the user.
- Suggest the current LTS from https://nodejs.org, or `nvm install --lts` if they use nvm.
- Ask before installing anything.

## 2. Run it

Run it on the computer where the user uses Claude Code, since that's where the history lives:

```bash
npx @badralz/ccwrapped
```

- It takes a few seconds, longer with a very large history.
- It prints a short summary, a link and a QR code. It sends nothing over the network.
- The QR code only prints in a real terminal. When you run it through a tool whose output is captured, you get the summary and the link without the QR.
- If the user's history lives somewhere else, set `CLAUDE_CONFIG_DIR` to that folder first.

## 3. Get it onto their phone

Tell the user to **scan the QR code with their phone's camera**, or open the printed link on their phone. If you ran the command yourself and no QR code printed, show them the link, or suggest they run `npx @badralz/ccwrapped` in their own terminal to get the QR code. The story plays full screen and they tap to skip. At the end, **Save video** hands an MP4 to the share sheet, so they can pick Save Video or Instagram. On a desktop browser the same button downloads the file.

If the QR code won't scan (a small terminal window can break it), copy the plain link into a message to themselves, or run `npx @badralz/ccwrapped --open` to open it in a browser on this computer.

## 4. Options

Ask the user before using these, since both change what's in the link or the video:

| Option            | When to offer it                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| `--hide-projects` | They don't want project folder names in the link at all. Offer this if they work on client or private code. |
| `--year <yyyy>`   | They want another year, like `--year 2025`.                                                                 |

Other options: `--open` opens the link in the browser, `--no-qr` skips the QR code, and `--json` prints the stats it would put in the link, for debugging.

The site also has a "Hide project names" toggle in the row of controls at the top of the story, next to the theme button. It's on by default.

## Common messages

| Message                                                       | Fix                                                                                                                                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `No Claude Code history found in …`                           | Wrong machine or folder. Run it where Claude Code is used, or set `CLAUDE_CONFIG_DIR`.                                                                        |
| `No Claude Code activity in 2026.`                            | Nothing recorded for that year. Try `--year` with another year.                                                                                               |
| `this link is long, so the QR code may …`                     | Use the plain link or `--open`. Try `--hide-projects` to shorten it.                                                                                          |
| The QR code looks broken                                      | Widen the terminal to at least 80 columns and use a monospace font, or use the link.                                                                          |
| `Couldn't make the video. Tap Save to try again.` on the site | Tap Save video again. If it still fails, the site shows "Couldn't make a video here, so here's the summary card" and gives a PNG of the summary card instead. |

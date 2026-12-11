import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { inflateRawSync } from 'node:zlib';
import { parseCliArgs, UsageError } from './args.js';
import { buildLink } from './link.js';
import { claudeDir } from './paths.js';
import { renderQr } from './qr.js';
import { readStatsCache } from './scan/cache.js';
import { scanTranscripts } from './scan/scan.js';
import { fromBase64Url, SITE_ORIGIN, unpack } from './shared/payload.js';
import type { WrappedStats } from './shared/types.js';
import { buildStats } from './stats/build.js';
import { projectName } from './stats/names.js';
import { summaryLines } from './summary.js';
import { startSpinner } from './ui/spinner.js';

export interface Out {
  write(s: string): unknown;
  isTTY?: boolean;
}

export type LinkResult = { url: string; stats: WrappedStats; dropped: string[]; overBudget: boolean };

export interface AppDeps {
  stdout: Out;
  stderr: Out;
  env: NodeJS.ProcessEnv;
  home: string;
  version: string;
  now: () => Date;
  /** Undefined in production: the machine's own zone. */
  timeZone?: string;
  openUrl: (u: string) => Promise<void>;
  /** Test seams. */
  buildLink?: (s: WrappedStats) => LinkResult;
  selfCheck?: (url: string, stats: WrappedStats) => boolean;
}

export const HELP = `ccwrapped: your year with Claude Code, as a story you can post

usage
  npx @badralz/ccwrapped    summary, a link and a QR code to open on your phone

options
  --year <yyyy>     a year other than this one
  --hide-projects   leave project names out of the link
  --open            open the link in your browser
  --json            print your stats as JSON and exit (no link)
  --no-qr           don't print the QR code (it only prints in a terminal)
  -h, --help        show this help
  -v, --version     show the version

Everything is read from your own machine; the link carries your numbers in its
fragment, which browsers never send anywhere. Unofficial. Not affiliated with Anthropic or Spotify.
`;

const REPORT =
  'Something went wrong building your link. Please report this at https://github.com/Sezos/ccwrapped/issues';
/** Plain words for what fitToBudget trimmed (its ids are internal). */
const DROPPED_WORDS: Record<string, string> = {
  weeks: 'weekly strip',
  'tools>3': 'tools beyond 3',
  'projects>3': 'projects beyond 3',
  projectNames12: 'long project names shortened',
  names12: 'long names shortened',
};
const OVER_BUDGET = 'Heads up: this link is long, so the QR code may be hard to scan. Use the link or --open instead.';

/** Decodes the fragment the way the site will and checks it comes back as the same stats. */
export function verifyLink(url: string, stats: WrappedStats): boolean {
  try {
    const prefix = `${SITE_ORIGIN}/#`;
    if (!url.startsWith(prefix)) return false;
    const json = inflateRawSync(fromBase64Url(url.slice(prefix.length))).toString('utf8');
    return isDeepStrictEqual(unpack(JSON.parse(json)), stats);
  } catch {
    return false;
  }
}

async function isDir(p: string): Promise<boolean> {
  try {
    return (await stat(p)).isDirectory();
  } catch {
    return false;
  }
}

export async function run(argv: string[], d: AppDeps): Promise<number> {
  let opts: ReturnType<typeof parseCliArgs>;
  try {
    opts = parseCliArgs(argv);
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    d.stderr.write(`ccwrapped: ${e.message}\nrun ccwrapped --help to see the options\n`);
    return 2;
  }
  if (opts.help) {
    d.stdout.write(HELP);
    return 0;
  }
  if (opts.version) {
    d.stdout.write(`${d.version}\n`);
    return 0;
  }

  const dir = claudeDir(d.env, d.home);
  if (!(await isDir(dir))) {
    d.stderr.write(`No Claude Code history found in ${dir}. Use Claude Code for a bit, then run this again.\n`);
    return 1;
  }
  const year = opts.year ?? d.now().getFullYear();
  const color = Boolean(d.stdout.isTTY) && !d.env.NO_COLOR;
  const dim = (s: string) => (color ? `\x1b[2m${s}\x1b[0m` : s);

  const spinner = startSpinner(d.stderr, 'reading your history...', Boolean(d.stderr.isTTY) && !d.env.NO_COLOR);
  let stats: WrappedStats | null;
  try {
    const t = await scanTranscripts(
      join(dir, 'projects'),
      {
        year,
        timeZone: d.timeZone,
        projectName: (cwd) => projectName(cwd, d.home),
      },
      (done, total) =>
        spinner.update(
          `reading your history... ${done.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} files`,
        ),
    );
    const cache = await readStatsCache(join(dir, 'stats-cache.json'));
    stats = buildStats(t, cache, { year, hideProjects: opts.hideProjects });
  } catch (e) {
    spinner.stop();
    d.stderr.write(`ccwrapped: ${e instanceof Error ? e.message : String(e)}\n`);
    return 1;
  }
  spinner.stop();
  if (!stats) {
    d.stderr.write(`No Claude Code activity in ${year}.\n`);
    return 1;
  }

  if (opts.json) {
    d.stdout.write(`${JSON.stringify(stats, null, 2)}\n`);
    return 0;
  }

  let link: LinkResult;
  try {
    link = (d.buildLink ?? buildLink)(stats);
  } catch {
    d.stderr.write(`${REPORT}\n`);
    return 1;
  }
  if (!(d.selfCheck ?? verifyLink)(link.url, link.stats)) {
    d.stderr.write(`${REPORT}\n`);
    return 1;
  }

  const out = [...summaryLines(stats), ''];
  if (link.dropped.length > 0) {
    out.push(dim(`Trimmed to fit the link: ${link.dropped.map((id) => DROPPED_WORDS[id] ?? id).join(', ')}`));
  }
  if (link.overBudget) out.push(dim(OVER_BUDGET));
  out.push(link.url);
  // Half-block QR codes are for a person at a terminal; piped output (agents, files) gets just the link.
  if (opts.qr && d.stdout.isTTY) out.push('', renderQr(link.url));
  d.stdout.write(`${out.join('\n')}\n`);

  if (opts.open) {
    try {
      await d.openUrl(link.url);
    } catch {
      d.stderr.write('Could not open your browser. Use the link above instead.\n');
    }
  }
  return 0;
}

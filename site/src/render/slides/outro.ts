import { personality } from '@shared/personality.js';
import type { WrappedStats } from '@shared/types.js';
import type { DrawOp, SlideLayout } from '../ops.js';
import {
  BOT,
  CAP,
  chrome,
  commas,
  fitLine,
  fitSize,
  HEAVY,
  LIGHT,
  palette,
  phase,
  plural,
  reveal,
  text,
  WIDTH,
  X0,
} from './kit.js';

export const DISCLAIMER = 'Unofficial. Not affiliated with Anthropic or Spotify.';

/**
 * "41 of 52 weeks tracked" when some week of the year has no data; null when all 53 have some.
 * Reads the scalar `weeksTracked`, not the strip, so the line survives a link that dropped `weeks`.
 */
export function weeksTracked(tracked: number): string | null {
  if (tracked >= 53) return null;
  return `${Math.min(52, tracked)} of 52 weeks tracked`;
}

function rows(s: WrappedStats): [string, string][] {
  const out: [string, string][] = [
    [commas(s.messages), plural(s.messages, 'message', 'messages')],
    [`${commas(s.longestStreak)} ${plural(s.longestStreak, 'day', 'days')}`, 'longest streak'],
  ];
  if (s.models[0]) out.push([s.models[0].name, 'top model']);
  if (s.tools[0]) out.push([`${s.tools[0].name} ×${commas(s.tools[0].count)}`, 'top tool']);
  return out;
}

/** Summary card: headline stats, the personality, how to get your own, and the disclaimer. Never project names. */
export const outro: SlideLayout = (c, t) => {
  const { stats: s, measure: m } = c;
  const pal = palette(c);
  const ops: DrawOp[] = chrome(c, null, t);

  let y = 330;
  rows(s).forEach(([value, label], i) => {
    const v = fitLine(m, value, HEAVY, WIDTH, 84, 40);
    y += CAP * 84 + 14;
    const vy = y;
    y += 46;
    const ly = y;
    y += 30;
    ops.push(
      ...reveal(
        [text(X0, vy, v.text, v.size, HEAVY, pal.fg), text(X0, ly, label, 36, LIGHT, pal.muted)],
        phase(t, i * 0.06, 0.25 + i * 0.06),
        30,
      ),
    );
  });

  // Personality panel: accent field, text in the slide colour.
  const { adjective, noun } = personality(s);
  const pad = 40;
  const lines = [`The ${adjective}`, noun];
  const ls = Math.min(...lines.map((l) => fitSize(m, l, HEAVY, WIDTH - pad * 2, 76)));
  const py = y + 24;
  const ph = Math.round(66 + 16 + CAP * ls + ls * 1.0 + 40);
  ops.push(
    ...reveal(
      [
        { op: 'rect', x: X0, y: py, w: WIDTH, h: ph, fill: pal.accent },
        text(X0 + pad, py + 66, 'Personality', 36, LIGHT, pal.bg),
        ...lines.map((l, i) => text(X0 + pad, py + 66 + 16 + CAP * ls + i * ls, l, ls, HEAVY, pal.bg)),
      ],
      phase(t, 0.25, 0.5),
      30,
    ),
  );

  // The command, in an outlined box.
  const by = py + ph + 34;
  const bh = 110;
  const stroke = 6;
  const cmd = 'npx @badralz/ccwrapped';
  const cs = fitSize(m, cmd, HEAVY, WIDTH - pad * 2, 60);
  ops.push(
    ...reveal(
      [
        { op: 'rect', x: X0, y: by, w: WIDTH, h: stroke, fill: pal.fg },
        { op: 'rect', x: X0, y: by + bh - stroke, w: WIDTH, h: stroke, fill: pal.fg },
        { op: 'rect', x: X0, y: by, w: stroke, h: bh, fill: pal.fg },
        { op: 'rect', x: X0 + WIDTH - stroke, y: by, w: stroke, h: bh, fill: pal.fg },
        text(X0 + pad, by + bh / 2 + (CAP * cs) / 2, cmd, cs, HEAVY, pal.fg),
      ],
      phase(t, 0.4, 0.65),
      30,
    ),
  );

  // Footer lines sit at the bottom of the safe zone: fade only.
  const foot = phase(t, 0.55, 0.8);
  const footer: DrawOp[] = [text(X0, by + bh + 64, 'ccwrapped.badral.dev', 40, LIGHT, pal.fg)];
  const weeks = weeksTracked(s.weeksTracked);
  if (weeks !== null) footer.push(text(X0, by + bh + 118, weeks, 32, LIGHT, pal.muted));
  const disc = fitLine(m, DISCLAIMER, LIGHT, WIDTH, 28, 20);
  footer.push(text(X0, BOT - 14, disc.text, disc.size, LIGHT, pal.muted));
  ops.push(...reveal(footer, foot, 0));
  return ops;
};

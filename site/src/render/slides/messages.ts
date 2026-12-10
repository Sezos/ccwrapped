import type { DrawOp, SlideLayout } from '../ops.js';
import {
  CAP,
  chrome,
  commas,
  fitLine,
  fitNumber,
  fitSize,
  fromLabel,
  HEAVY,
  LIGHT,
  numberOps,
  numberWithWord,
  palette,
  phase,
  plural,
  reveal,
  settle,
  text,
  WIDTH,
  X0,
} from './kit.js';

/** The big number: messages, with sessions beside and prompts as a small ranged line. */
export const messages: SlideLayout = (c, t) => {
  const { stats: s, measure: m } = c;
  const pal = palette(c);
  const ops: DrawOp[] = chrome(c, 'You and Claude Code traded', t);

  const final = commas(s.messages);
  const hs = fitNumber(m, final, HEAVY, WIDTH, 340);
  const word = plural(s.messages, 'message', 'messages');
  const ws = fitSize(m, word, HEAVY, WIDTH, 150);
  // Number and word sit together between the kicker and the sessions line.
  const heroY = settle(CAP * hs + 48 + CAP * ws * 1.3, 480, 1290) + CAP * hs;
  const count = phase(t, 0.05, 0.6);
  ops.push(...reveal(numberOps(m, commas(s.messages * count), X0, heroY, hs, HEAVY, pal.fg), phase(t, 0, 0.15), 0));

  ops.push(...reveal([text(X0, heroY + 48 + CAP * ws, word, ws, HEAVY, pal.fg)], phase(t, 0.12, 0.42), 40));

  const sessions = Math.round(s.sessions * phase(t, 0.3, 0.75));
  ops.push(
    ...reveal(
      numberWithWord(
        c,
        commas(s.sessions),
        commas(sessions),
        plural(s.sessions, 'session', 'sessions'),
        1400,
        pal.accent,
      ),
      phase(t, 0.3, 0.5),
      40,
    ),
  );

  if (s.detailFrom !== null && s.prompts > 0) {
    const range = fromLabel(s.since, s.detailFrom);
    const line = `${commas(s.prompts)} ${plural(s.prompts, 'prompt', 'prompts')}${range ? ` · ${range}` : ''}`;
    const fit = fitLine(m, line, LIGHT, WIDTH, 40, 28);
    ops.push(...reveal([text(X0, 1496, fit.text, fit.size, LIGHT, pal.muted)], phase(t, 0.45, 0.75), 0));
  }
  return ops;
};

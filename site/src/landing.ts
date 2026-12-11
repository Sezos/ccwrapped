import { PayloadError } from '@shared/payload.js';

export const COMMAND = 'npx @badralz/ccwrapped';

/** Why the landing page shows instead of the story: no link, or a link that won't play. */
export type LandingReason = 'none' | 'broken' | 'newer' | 'old-browser' | 'failed';

/** The notice above the landing copy. Backtick-quoted spans render as code. */
export const NOTICES: Record<Exclude<LandingReason, 'none'>, string> = {
  broken: 'This link looks cut off. Run `npx @badralz/ccwrapped` to get a fresh one.',
  newer:
    'This link was made by a newer version of ccwrapped than this page knows. Reload the page, or try again later.',
  'old-browser':
    'This browser is too old to play the story. Open the link on iOS 16.4 or newer, or in a current browser.',
  failed: "Couldn't start the story. Reload the page to try again.",
};

export const BROKEN_MESSAGE = NOTICES.broken;

/** Picks the notice for a decode failure. */
export function reasonFor(err: unknown): Exclude<LandingReason, 'none' | 'failed'> {
  return err instanceof PayloadError ? err.kind : 'broken';
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function link(href: string, text: string): HTMLAnchorElement {
  const a = el('a', text);
  a.href = href;
  return a;
}

/** A full-width band in one of the story's slide colours, with a content column inside. */
function band(color: 'yellow' | 'pink' | 'cyan' | 'lilac' | 'ink', label?: string): [HTMLElement, HTMLElement] {
  const section = el('section', undefined, `band band-${color}`);
  if (label) section.setAttribute('aria-label', label);
  const inner = el('div', undefined, 'band-inner');
  section.append(inner);
  return [section, inner];
}

/** The copy-the-command row, plus "Send to my computer" where the share sheet exists (phones). */
function commandRow(): HTMLElement {
  const wrap = el('div', undefined, 'run');
  const row = el('div', undefined, 'command');
  const code = el('code', COMMAND);
  const copy = el('button', 'Copy');
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(COMMAND);
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = 'Press Ctrl+C';
    }
    setTimeout(() => {
      copy.textContent = 'Copy';
    }, 1500);
  });
  row.append(code, copy);
  wrap.append(row);

  const hint = el('p', undefined, 'hint');
  hint.append('Run it on the computer where you use Claude Code. Needs Node 22 or newer.');
  wrap.append(hint);

  if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
    const send = el('button', 'Send to my computer', 'send');
    send.type = 'button';
    send.addEventListener('click', () => {
      navigator.share({ text: COMMAND }).catch(() => {});
    });
    wrap.append(send);
  }
  return wrap;
}

/** A phone playing a sample story (invented numbers). Still image for reduced motion; a pause button otherwise. */
function samplePhone(): HTMLElement {
  const figure = el('figure', undefined, 'phone');
  const screen = el('div', undefined, 'screen');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const video = el('video');
  video.src = '/media/sample-story.mp4';
  video.poster = '/media/sample-story.jpg';
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = reduce ? 'none' : 'auto';
  video.setAttribute('aria-label', 'A sample story with made-up numbers');
  screen.append(video);
  figure.append(screen);

  const toggle = el('button', reduce ? 'Play sample' : 'Pause sample', 'phone-toggle');
  toggle.type = 'button';
  const sync = () => {
    toggle.textContent = video.paused ? 'Play sample' : 'Pause sample';
  };
  // Browsers pause background media; resume on return unless the visitor paused it.
  let userPaused = reduce;
  toggle.addEventListener('click', () => {
    userPaused = !video.paused;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !userPaused && video.isConnected) void video.play().catch(sync);
  });
  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);
  if (!reduce) {
    video.autoplay = true;
    void video.play().catch(sync);
  }
  figure.append(toggle);
  figure.append(el('figcaption', 'Sample story, made-up numbers'));
  return figure;
}

const REELS = [
  { lang: 'en', label: 'English' },
  { lang: 'mn', label: 'Монгол' },
] as const;

/** The promo reel, with a switch between the English and Mongolian cuts. Loads only on play. */
function reelSection(): HTMLElement {
  const [section, inner] = band('ink', 'The reel');
  section.classList.add('reel');
  inner.classList.add('split');

  const text = el('div', undefined, 'reel-text');
  text.append(el('h2', 'Watch the reel'));
  text.append(el('p', '25 seconds: run the command, scan the code, watch the year play back.', 'reel-lede'));

  const video = el('video');
  const pick = (lang: (typeof REELS)[number]['lang']) => {
    video.pause();
    video.src = `/media/reel-${lang}.mp4`;
    video.poster = `/media/reel-${lang}.jpg`;
    for (const b of switcher.querySelectorAll('button')) {
      b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    }
  };
  const switcher = el('div', undefined, 'reel-langs');
  switcher.setAttribute('role', 'group');
  switcher.setAttribute('aria-label', 'Reel language');
  for (const { lang, label } of REELS) {
    const b = el('button', label);
    b.type = 'button';
    b.dataset.lang = lang;
    b.addEventListener('click', () => pick(lang));
    switcher.append(b);
  }
  text.append(switcher);
  text.append(el('p', 'The people in it are AI-generated. The terminal and the story are real.', 'reel-note'));

  const frame = el('div', undefined, 'reel-frame');
  video.controls = true;
  video.playsInline = true;
  video.preload = 'none';
  video.setAttribute('aria-label', 'ccwrapped promo reel');
  frame.append(video);
  pick('en');

  inner.append(text, frame);
  return section;
}

const STEPS: [string, string][] = [
  ['Run it', 'In your terminal. It reads the logs Claude Code already keeps and prints a link and a QR code.'],
  ['Scan it', "Point your phone's camera at the QR code. The story plays full screen. Tap to skip ahead."],
  ['Save it', 'Save video gives you a 1080×1920 MP4, ready for Stories and Reels.'],
];

const COVERS = [
  'Messages traded',
  'Longest streak',
  'Busiest hour',
  'Go-to model',
  'Top tools',
  'Top projects',
  'Tokens',
  'Your Claude Code personality',
];

const PRIVACY = [
  'Everything is computed on your computer, from the logs Claude Code already keeps there.',
  'The link carries only totals: counts, dates, top model, tool and project names. No prompts, no code.',
  'The part after # never reaches the server. This page decodes it in your browser.',
];

export function showLanding(root: HTMLElement, reason: LandingReason): void {
  root.replaceChildren();
  const main = el('main', undefined, 'landing');

  // Hero: what it is, the command, and the story itself.
  const [hero, heroInner] = band('yellow');
  hero.classList.add('hero');
  const copy = el('div', undefined, 'hero-copy');
  if (reason !== 'none') {
    const note = el('p', undefined, 'notice');
    // Backtick-quoted spans become <code> nodes (DOM only, no innerHTML).
    NOTICES[reason].split('`').forEach((part, i) => {
      note.append(i % 2 === 1 ? el('code', part) : document.createTextNode(part));
    });
    note.setAttribute('role', 'alert');
    copy.append(note);
  }
  copy.append(el('p', 'ccwrapped', 'mark'));
  copy.append(el('h1', 'Your year with Claude Code, wrapped'));
  copy.append(
    el(
      'p',
      'One command reads your Claude Code history and turns it into a short story for your phone. Save it as a video and post it.',
      'lede',
    ),
  );
  copy.append(commandRow());
  heroInner.append(copy, samplePhone());
  main.append(hero);

  main.append(reelSection());

  // How it works: a real sequence, drawn like the story's top-tools list.
  const [how, howInner] = band('pink');
  howInner.classList.add('split');
  howInner.append(el('h2', 'Three steps, about a minute'));
  const steps = el('ol', undefined, 'steps');
  STEPS.forEach(([title, body], i) => {
    const li = el('li');
    li.append(el('span', String(i + 1), 'step-n'));
    const text = el('div');
    text.append(el('h3', title), el('p', body));
    li.append(text);
    steps.append(li);
  });
  howInner.append(steps);
  main.append(how);

  // What the story covers.
  const [covers, coversInner] = band('cyan');
  coversInner.classList.add('split');
  coversInner.append(el('h2', 'What your story covers'));
  const coversBody = el('div');
  const list = el('ul', undefined, 'covers');
  COVERS.forEach((t, i) => {
    list.append(el('li', t, i === COVERS.length - 1 ? 'persona' : undefined));
  });
  coversBody.append(list);
  const hide = el('p', undefined, 'aside');
  hide.append(
    'Rather keep project names out? Run it with ',
    el('code', '--hide-projects'),
    ', or switch on Hide project names in the story.',
  );
  coversBody.append(hide);
  coversInner.append(coversBody);
  main.append(covers);

  // Privacy.
  const [privacy, privacyInner] = band('lilac');
  privacyInner.classList.add('split');
  privacyInner.append(el('h2', 'Your history stays on your computer'));
  const points = el('ul', undefined, 'points');
  for (const t of PRIVACY) points.append(el('li', t));
  privacyInner.append(points);
  main.append(privacy);

  // Footer.
  const [foot, footInner] = band('ink');
  foot.classList.add('foot');
  const links = el('p', undefined, 'foot-links');
  links.append(
    link('https://github.com/Sezos/ccwrapped', 'Source on GitHub'),
    link('https://www.npmjs.com/package/@badralz/ccwrapped', 'npm package'),
  );
  footInner.append(links, el('p', 'Unofficial. Not affiliated with Anthropic or Spotify.', 'disclaimer'));
  main.append(foot);

  root.append(main);
}

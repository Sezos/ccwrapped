// Slide look: three flat-colour palettes and one typeface (Science Gothic, OFL).
// `bg` cycles per slide. `fg` is for all text and meets WCAG 4.5:1 on every bg.
// `accent` marks the one thing a slide points at (peak bar, personality panel).
// `muted` is for secondary lines and axis labels.
//
// Type: weight 900 for numbers and headlines, 600 for small lines. Digits are
// proportional by default and canvas can't switch on `tnum`, so a counting-up
// number should be drawn digit by digit in fixed-width cells.

export type ThemeName = 'highlighter' | 'signal' | 'nightshift';

export const THEMES: Record<ThemeName, { bg: string[]; fg: string; accent: string; muted: string }> = {
  // Loud light fields, ink type. The default.
  highlighter: {
    bg: ['#FFE34A', '#FF9BD2', '#7DE3F4', '#C4B0FF'],
    fg: '#160E2E',
    accent: '#3517E8',
    muted: '#463A66',
  },
  // Saturated mid fields, white type.
  signal: {
    bg: ['#2340D9', '#C8102E', '#6A2BD9', '#B5126B', '#0B6670'],
    fg: '#FFFFFF',
    accent: '#FFE34A',
    muted: '#F0EAFF',
  },
  // Deep fields, warm white type.
  nightshift: {
    bg: ['#14215E', '#3D0F4A', '#5C0B24', '#06404A', '#2B1663'],
    fg: '#FFF3E2',
    accent: '#FFD23F',
    muted: '#C8BFE6',
  },
};

/** Canvas font family name, e.g. `ctx.font = \`900 120px ${FONT_FAMILY}\``. No spaces, so it needs no quotes. */
export const FONT_FAMILY = 'ScienceGothic';

// One woff2 per subset and weight (copied into public/fonts from @fontsource/science-gothic). Each face only claims
// its own unicode range, so together they behave as one family. cyrillic-ext carries the
// Mongolian letters Ө ө Ү ү.
const SUBSETS: { name: string; range: string }[] = [
  {
    name: 'latin',
    range:
      'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  },
  {
    name: 'latin-ext',
    range:
      'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  },
  { name: 'cyrillic', range: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116' },
  { name: 'cyrillic-ext', range: 'U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F' },
];
const WEIGHTS = ['600', '900'];

/** How long the player waits for the slide font before drawing with the fallback. */
export const FONT_TIMEOUT_MS = 3_000;

export type FontOutcome = 'loaded' | 'timeout' | 'failed';

/** Races a font load against `ms`. Settles exactly once; a load that finishes late doesn't change the answer. */
export function raceFont(load: Promise<void>, ms: number): Promise<FontOutcome> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve('timeout'), ms);
    load.then(
      () => {
        clearTimeout(timer);
        resolve('loaded');
      },
      () => {
        clearTimeout(timer);
        resolve('failed');
      },
    );
  });
}

let loading: Promise<void> | undefined;
/** Set once the player gave up on the font: a late load must not swap fonts mid-session. */
let givenUp = false;

/**
 * Loads every face of the slide font into `document.fonts`, all at once after the last one
 * arrives, so the story never draws with half the faces. Safe to call more than once.
 */
export function loadFont(): Promise<void> {
  loading ??= (async () => {
    const base = `${import.meta.env.BASE_URL}fonts/`;
    const faces = WEIGHTS.flatMap((weight) =>
      SUBSETS.map(
        ({ name, range }) =>
          new FontFace(FONT_FAMILY, `url(${base}science-gothic-${name}-${weight}-normal.woff2) format('woff2')`, {
            weight,
            style: 'normal',
            unicodeRange: range,
          }),
      ),
    );
    await Promise.all(faces.map((face) => face.load()));
    if (givenUp) return;
    for (const face of faces) document.fonts.add(face);
  })().catch((err: unknown) => {
    loading = undefined;
    throw err;
  });
  return loading;
}

/**
 * Waits up to `ms` for the slide font. On a timeout or failure the session keeps the fallback
 * font for good: canvasMeasure caches text widths, so swapping fonts later would misplace text.
 */
export async function readyFont(ms = FONT_TIMEOUT_MS): Promise<FontOutcome> {
  if (givenUp) return 'timeout';
  const outcome = await raceFont(loadFont(), ms);
  if (outcome !== 'loaded') givenUp = true;
  return outcome;
}

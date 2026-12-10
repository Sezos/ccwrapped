import { afterEach, describe, expect, it, vi } from 'vitest';
import { FONT_TIMEOUT_MS, raceFont, THEMES } from '../src/render/theme.js';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('THEMES', () => {
  it('has exactly three themes', () => {
    expect(Object.keys(THEMES)).toHaveLength(3);
  });

  for (const [name, theme] of Object.entries(THEMES)) {
    describe(name, () => {
      it('has 4–5 slide colours', () => {
        expect(theme.bg.length).toBeGreaterThanOrEqual(4);
        expect(theme.bg.length).toBeLessThanOrEqual(5);
      });

      it('uses #rrggbb colours only', () => {
        for (const c of [...theme.bg, theme.fg, theme.accent, theme.muted]) {
          expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
        }
      });

      it('keeps fg at WCAG 4.5:1 or better on every bg', () => {
        for (const bg of theme.bg) {
          expect(contrast(theme.fg, bg), `${theme.fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    });
  }
});

describe('raceFont', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is "loaded" when the font arrives in time', async () => {
    vi.useFakeTimers();
    const r = raceFont(new Promise<void>((res) => setTimeout(res, 2_000)), FONT_TIMEOUT_MS);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(await r).toBe('loaded');
  });

  it('is "timeout" after ~3 s, even if the font never settles', async () => {
    vi.useFakeTimers();
    expect(FONT_TIMEOUT_MS).toBe(3_000);
    let out: string | undefined;
    void raceFont(new Promise<void>(() => {}), FONT_TIMEOUT_MS).then((o) => {
      out = o;
    });
    await vi.advanceTimersByTimeAsync(FONT_TIMEOUT_MS - 1);
    expect(out).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(out).toBe('timeout');
  });

  it('stays "timeout" when the font turns up late', async () => {
    vi.useFakeTimers();
    const r = raceFont(new Promise<void>((res) => setTimeout(res, 5_000)), 3_000);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await r).toBe('timeout');
  });

  it('is "failed" when loading rejects', async () => {
    expect(await raceFont(Promise.reject(new Error('404')), 3_000)).toBe('failed');
  });
});

describe('readyFont', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  /** Fake FontFace whose load() resolves when `release()` is called. */
  function fakeFonts() {
    const added: unknown[] = [];
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => {
      release = r;
    });
    vi.stubGlobal(
      'FontFace',
      class {
        load() {
          return gate.then(() => this);
        }
      },
    );
    vi.stubGlobal('document', { fonts: { add: (f: unknown) => added.push(f) } });
    return { added, release: () => release() };
  }

  it('adds every face at once when the font loads in time', async () => {
    const f = fakeFonts();
    const { readyFont } = await import('../src/render/theme.js');
    const r = readyFont(3_000);
    f.release();
    expect(await r).toBe('loaded');
    expect(f.added).toHaveLength(8);
  });

  it('keeps the fallback for the whole session after a timeout: a late font is never added', async () => {
    vi.useFakeTimers();
    const f = fakeFonts();
    const { readyFont } = await import('../src/render/theme.js');
    const r = readyFont(3_000);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(await r).toBe('timeout');
    f.release();
    await vi.advanceTimersByTimeAsync(10);
    expect(f.added).toHaveLength(0);
  });
});

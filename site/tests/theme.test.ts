import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/render/theme.js';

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

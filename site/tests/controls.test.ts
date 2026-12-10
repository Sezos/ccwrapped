import { describe, expect, it } from 'vitest';
import { guardedFrame, navTarget, nextTheme, readTheme, resolveIndex, saveTheme, THEME_KEY } from '../src/controls.js';

describe('navTarget', () => {
  it('left third goes back, the rest goes next', () => {
    expect(navTarget(100, 390)).toBe('back');
    expect(navTarget(129, 390)).toBe('back');
    expect(navTarget(130, 390)).toBe('next');
    expect(navTarget(300, 390)).toBe('next');
  });
});

describe('nextTheme', () => {
  it('cycles through all three and wraps', () => {
    expect(nextTheme('highlighter')).toBe('signal');
    expect(nextTheme('signal')).toBe('nightshift');
    expect(nextTheme('nightshift')).toBe('highlighter');
  });
});

describe('theme storage', () => {
  const fake = (v: string | null) => {
    const m = new Map<string, string>();
    if (v !== null) m.set(THEME_KEY, v);
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, x: string) => void m.set(k, x) };
  };
  it('reads a saved theme, defaults otherwise', () => {
    expect(readTheme(fake('signal'))).toBe('signal');
    expect(readTheme(fake('nope'))).toBe('highlighter');
    expect(readTheme(fake(null))).toBe('highlighter');
    expect(readTheme(undefined)).toBe('highlighter');
  });
  it('round-trips and survives a throwing store', () => {
    const s = fake(null);
    saveTheme(s, 'nightshift');
    expect(readTheme(s)).toBe('nightshift');
    const bad = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    };
    expect(readTheme(bad)).toBe('highlighter');
    expect(() => saveTheme(bad, 'signal')).not.toThrow();
  });
});

describe('resolveIndex', () => {
  const before = ['intro', 'messages', 'projects', 'tokens', 'outro'] as const;
  it('stays on the same slide when it survives', () => {
    expect(resolveIndex([...before], 3, ['intro', 'messages', 'tokens', 'outro'])).toBe(2);
  });
  it('moves to the next surviving slide when removed', () => {
    expect(resolveIndex([...before], 2, ['intro', 'messages', 'tokens', 'outro'])).toBe(2);
  });
  it('falls back to the last slide if nothing after survives', () => {
    expect(resolveIndex(['intro', 'projects'], 1, ['intro'])).toBe(0);
  });
});

describe('guardedFrame', () => {
  it('schedules the next frame before stepping, and keeps going after a throw', () => {
    const order: string[] = [];
    const errors: unknown[] = [];
    let calls = 0;
    const frame = guardedFrame(
      () => order.push('raf'),
      (now) => {
        order.push(`step ${now}`);
        calls++;
        if (calls === 1) throw new Error('bad frame');
      },
      (err) => errors.push(err),
    );
    frame(1);
    frame(2);
    frame(3);
    expect(order).toEqual(['raf', 'step 1', 'raf', 'step 2', 'raf', 'step 3']);
    expect(errors).toHaveLength(1);
  });

  it('reports only the first error, so a throw every frame does not flood the console', () => {
    const errors: unknown[] = [];
    const frame = guardedFrame(
      () => {},
      () => {
        throw new Error('again');
      },
      (err) => errors.push(err),
    );
    for (let i = 0; i < 5; i++) frame(i);
    expect(errors).toHaveLength(1);
  });
});

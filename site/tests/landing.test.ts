import { PayloadError } from '@shared/payload.js';
import { describe, expect, it } from 'vitest';
import { NOTICES, reasonFor } from '../src/landing.js';

describe('reasonFor', () => {
  it('maps each PayloadError kind to its own notice', () => {
    expect(reasonFor(new PayloadError('x'))).toBe('broken');
    expect(reasonFor(new PayloadError('x', 'newer'))).toBe('newer');
    expect(reasonFor(new PayloadError('x', 'old-browser'))).toBe('old-browser');
  });
  it('treats anything else as a broken link', () => {
    expect(reasonFor(new Error('x'))).toBe('broken');
    expect(reasonFor('x')).toBe('broken');
  });
});

describe('NOTICES', () => {
  it('keeps "cut off" for broken links only', () => {
    expect(NOTICES.broken).toContain('cut off');
    expect(NOTICES.newer).not.toContain('cut off');
    expect(NOTICES['old-browser']).not.toContain('cut off');
  });
  it('tells newer-link visitors to reload or try later', () => {
    expect(NOTICES.newer).toMatch(/newer version of ccwrapped/);
    expect(NOTICES.newer).toMatch(/[Rr]eload/);
    expect(NOTICES.newer).toMatch(/later/);
  });
  it('names the browser versions that work', () => {
    expect(NOTICES['old-browser']).toContain('iOS 16.4');
    expect(NOTICES['old-browser']).toMatch(/current browser/);
  });
  it('has a note for a story that failed to start', () => {
    expect(NOTICES.failed).toMatch(/^Couldn't start the story/);
  });
});

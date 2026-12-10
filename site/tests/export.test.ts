import { describe, expect, it } from 'vitest';
import {
  exportFileName,
  extForMime,
  frameTimes,
  pickExportPath,
  pickRecorderType,
  RECORDER_TYPES,
} from '../src/export/pick.js';

describe('pickExportPath', () => {
  it('uses WebCodecs when AVC encodes', () => {
    expect(pickExportPath({ webcodecsAvc: true, mediaRecorderTypes: [] })).toBe('webcodecs');
    expect(pickExportPath({ webcodecsAvc: true, mediaRecorderTypes: ['video/mp4'] })).toBe('webcodecs');
  });
  it('falls back to MediaRecorder without AVC', () => {
    expect(pickExportPath({ webcodecsAvc: false, mediaRecorderTypes: ['video/mp4'] })).toBe('recorder');
    expect(pickExportPath({ webcodecsAvc: false, mediaRecorderTypes: ['video/webm'] })).toBe('recorder');
  });
  it('falls back to a PNG with neither', () => {
    expect(pickExportPath({ webcodecsAvc: false, mediaRecorderTypes: [] })).toBe('png');
  });
});

describe('frameTimes', () => {
  it('gives fps frames per second, from 0, strictly increasing', () => {
    const ts = frameTimes(2, 30);
    expect(ts).toHaveLength(60);
    expect(ts[0]).toBe(0);
    for (let i = 1; i < ts.length; i++) expect(ts[i]).toBeGreaterThan(ts[i - 1]);
  });
  it('places frame i at i/fps and stays inside the timeline', () => {
    const ts = frameTimes(30.5, 30);
    expect(ts).toHaveLength(915);
    expect(ts[30]).toBe(1);
    expect(ts[ts.length - 1]).toBeLessThan(30.5);
  });
  it('rounds float totals instead of dropping or adding a frame', () => {
    expect(frameTimes(0.1 + 0.2, 10)).toHaveLength(3);
  });
  it('gives an empty list for an empty timeline', () => {
    expect(frameTimes(0, 30)).toEqual([]);
  });
});

describe('pickRecorderType', () => {
  it('prefers MP4 over WebM', () => {
    expect(pickRecorderType(() => true)).toMatch(/^video\/mp4/);
    expect(pickRecorderType((t) => t.startsWith('video/webm'))).toMatch(/^video\/webm/);
  });
  it('returns undefined when nothing records', () => {
    expect(pickRecorderType(() => false)).toBeUndefined();
  });
  it('lists every MP4 candidate before any WebM one', () => {
    const firstWebm = RECORDER_TYPES.findIndex((t) => t.startsWith('video/webm'));
    const lastMp4 = RECORDER_TYPES.findLastIndex((t) => t.startsWith('video/mp4'));
    expect(lastMp4).toBeLessThan(firstWebm);
  });
});

describe('file names', () => {
  it('maps recorder MIME types to extensions', () => {
    expect(extForMime('video/mp4;codecs=avc1')).toBe('mp4');
    expect(extForMime('video/webm;codecs=vp9')).toBe('webm');
    expect(extForMime('image/png')).toBe('png');
  });
  it('names the file after the year', () => {
    expect(exportFileName(2026, 'mp4')).toBe('ccwrapped-2026.mp4');
    expect(exportFileName(2026, 'png')).toBe('ccwrapped-2026.png');
  });
});

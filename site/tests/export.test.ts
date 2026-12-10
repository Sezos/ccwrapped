import { afterEach, describe, expect, it, vi } from 'vitest';
import { type ExportSession, type ExportSteps, runExport, STALL_MS, StallError, watched } from '../src/export/chain.js';
import { type DeliverDeps, deliver, shouldShare } from '../src/export/deliver.js';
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

// --- fallback chain ---

type Calls = string[];

function steps(calls: Calls, over: Partial<ExportSteps<string>> = {}): ExportSteps<string> {
  return {
    webcodecsAvc: true,
    recorderType: 'video/mp4',
    webcodecs: async (onProgress) => {
      calls.push('webcodecs');
      onProgress(1);
      return 'mp4';
    },
    recorder: async (type) => {
      calls.push(`recorder:${type}`);
      return 'recorded';
    },
    png: async () => {
      calls.push('png');
      return 'png';
    },
    ...over,
  };
}

function hooks() {
  return { onProgress: vi.fn(), onFallback: vi.fn(), log: vi.fn() };
}

const fresh = (): ExportSession => ({ webcodecsFailed: false });

describe('runExport', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses WebCodecs when it works, without falling back', async () => {
    const calls: Calls = [];
    const h = hooks();
    const session = fresh();
    expect(await runExport(steps(calls), session, h)).toBe('mp4');
    expect(calls).toEqual(['webcodecs']);
    expect(h.onFallback).not.toHaveBeenCalled();
    expect(session.webcodecsFailed).toBe(false);
  });

  it('falls back to the recorder when WebCodecs throws', async () => {
    const calls: Calls = [];
    const h = hooks();
    const session = fresh();
    const s = steps(calls, {
      webcodecs: async () => {
        calls.push('webcodecs');
        throw new Error('encoder error');
      },
    });
    expect(await runExport(s, session, h)).toBe('recorded');
    expect(calls).toEqual(['webcodecs', 'recorder:video/mp4']);
    expect(h.onFallback).toHaveBeenCalledTimes(1);
    expect(h.log).toHaveBeenCalledTimes(1);
    expect(session.webcodecsFailed).toBe(true);
  });

  it('falls back to the recorder when WebCodecs stalls, and aborts the stalled encode', async () => {
    vi.useFakeTimers();
    const calls: Calls = [];
    const h = hooks();
    let aborted: unknown;
    const s = steps(calls, {
      webcodecs: (onProgress, signal) => {
        calls.push('webcodecs');
        signal.addEventListener('abort', () => {
          aborted = signal.reason;
        });
        onProgress(0.1);
        return new Promise<string>(() => {}); // never settles
      },
    });
    const done = runExport(s, fresh(), h);
    await vi.advanceTimersByTimeAsync(STALL_MS - 1);
    expect(calls).toEqual(['webcodecs']);
    await vi.advanceTimersByTimeAsync(1);
    expect(await done).toBe('recorded');
    expect(calls).toEqual(['webcodecs', 'recorder:video/mp4']);
    expect(aborted).toBeInstanceOf(StallError);
    expect(h.onFallback).toHaveBeenCalledTimes(1);
  });

  it('falls back to the PNG when the recorder throws', async () => {
    const calls: Calls = [];
    const h = hooks();
    const s = steps(calls, {
      webcodecsAvc: false,
      recorder: async () => {
        calls.push('recorder');
        throw new Error('recording failed');
      },
    });
    expect(await runExport(s, fresh(), h)).toBe('png');
    expect(calls).toEqual(['recorder', 'png']);
    expect(h.onFallback).toHaveBeenCalledTimes(1);
  });

  it('goes WebCodecs → recorder → PNG when both videos fail', async () => {
    const calls: Calls = [];
    const s = steps(calls, {
      webcodecs: async () => {
        calls.push('webcodecs');
        throw new Error('x');
      },
      recorder: async () => {
        calls.push('recorder');
        throw new Error('y');
      },
    });
    expect(await runExport(s, fresh(), hooks())).toBe('png');
    expect(calls).toEqual(['webcodecs', 'recorder', 'png']);
  });

  it('goes straight to the PNG when WebCodecs fails and nothing records', async () => {
    const calls: Calls = [];
    const s = steps(calls, {
      recorderType: undefined,
      webcodecs: async () => {
        calls.push('webcodecs');
        throw new Error('x');
      },
    });
    expect(await runExport(s, fresh(), hooks())).toBe('png');
    expect(calls).toEqual(['webcodecs', 'png']);
  });

  it('skips WebCodecs on a retry once it has failed this session', async () => {
    const calls: Calls = [];
    const session = fresh();
    const failing = steps(calls, {
      webcodecs: async () => {
        calls.push('webcodecs');
        throw new Error('x');
      },
    });
    await runExport(failing, session, hooks());
    calls.length = 0;
    const h = hooks();
    expect(await runExport(steps(calls), session, h)).toBe('recorded');
    expect(calls).toEqual(['recorder:video/mp4']);
    expect(h.onFallback).not.toHaveBeenCalled();
  });

  it('lets PNG errors reach the caller', async () => {
    const s = steps([], {
      webcodecsAvc: false,
      recorderType: undefined,
      png: async () => {
        throw new Error('no image');
      },
    });
    await expect(runExport(s, fresh(), hooks())).rejects.toThrow('no image');
  });
});

describe('watched', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('re-arms on every progress report, so a slow but moving encode is not a stall', async () => {
    vi.useFakeTimers();
    const onProgress = vi.fn();
    let report: (p: number) => void = () => {};
    let finish: (v: string) => void = () => {};
    const run = watched(
      (p) => {
        report = p;
        return new Promise<string>((r) => {
          finish = r;
        });
      },
      onProgress,
      1000,
    );
    for (let i = 1; i <= 5; i++) {
      await vi.advanceTimersByTimeAsync(900);
      report(i / 5);
    }
    finish('ok');
    expect(await run).toBe('ok');
    expect(onProgress).toHaveBeenCalledTimes(5);
  });

  it('ignores progress from an encode it already gave up on', async () => {
    vi.useFakeTimers();
    const onProgress = vi.fn();
    let report: (p: number) => void = () => {};
    const run = watched(
      (p) => {
        report = p;
        return new Promise<string>(() => {});
      },
      onProgress,
      1000,
    );
    const caught = run.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await caught).toBeInstanceOf(StallError);
    report(0.5);
    expect(onProgress).not.toHaveBeenCalled();
  });

  it('turns a synchronous throw into a rejection', async () => {
    await expect(
      watched(
        () => {
          throw new Error('boom');
        },
        () => {},
        1000,
      ),
    ).rejects.toThrow('boom');
  });
});

// --- delivery ---

describe('shouldShare', () => {
  it('shares only on touch devices that can share files', () => {
    expect(shouldShare({ coarsePointer: true, canShareFiles: true })).toBe(true);
    expect(shouldShare({ coarsePointer: false, canShareFiles: true })).toBe(false);
    expect(shouldShare({ coarsePointer: true, canShareFiles: false })).toBe(false);
    expect(shouldShare({ coarsePointer: false, canShareFiles: false })).toBe(false);
  });
});

describe('deliver', () => {
  const file = new File([new Uint8Array(4)], 'ccwrapped-2026.mp4', { type: 'video/mp4' });

  function nav(share: (data: ShareData) => Promise<void>, coarse = true) {
    const downloads: File[] = [];
    const shares: ShareData[] = [];
    const deps: DeliverDeps = {
      coarsePointer: () => coarse,
      canShare: () => true,
      share: (data) => {
        shares.push(data);
        return share(data);
      },
      download: (f) => downloads.push(f),
    };
    return { deps, downloads, shares };
  }

  const reject = (name: string) => async () => {
    throw new DOMException('x', name);
  };

  it('shares on a phone', async () => {
    const n = nav(async () => {});
    expect(await deliver(file, n.deps)).toBe('shared');
    expect(n.shares).toEqual([{ files: [file], title: 'My year with Claude Code' }]);
    expect(n.downloads).toEqual([]);
  });

  it('counts a closed share sheet (AbortError) as shared', async () => {
    const n = nav(reject('AbortError'));
    expect(await deliver(file, n.deps)).toBe('shared');
    expect(n.downloads).toEqual([]);
  });

  it('asks for another tap on NotAllowedError instead of downloading', async () => {
    const n = nav(reject('NotAllowedError'));
    expect(await deliver(file, n.deps)).toBe('retry');
    expect(n.downloads).toEqual([]);
  });

  it('downloads on any other share error', async () => {
    const n = nav(reject('DataError'));
    expect(await deliver(file, n.deps)).toBe('downloaded');
    expect(n.downloads).toEqual([file]);
  });

  it('downloads on desktop without opening the share sheet', async () => {
    const n = nav(async () => {}, false);
    expect(await deliver(file, n.deps)).toBe('downloaded');
    expect(n.shares).toEqual([]);
    expect(n.downloads).toEqual([file]);
  });
});

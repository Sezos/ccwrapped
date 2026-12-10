// Fast path: draw every frame offline and encode H.264 with WebCodecs through
// mediabunny, as fast as the encoder takes them. Frame i is timeline second i/30.
import { BufferTarget, CanvasSource, canEncodeVideo, Mp4OutputFormat, Output, Quality } from 'mediabunny';
import { H, W } from '../render/ops.js';
import { BITRATE, FPS, frameTimes } from './pick.js';
import type { Scene } from './scene.js';

const PROBE_MS = 5_000;

export async function canEncodeAvc(): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  try {
    const probe = canEncodeVideo('avc', {
      width: W,
      height: H,
      quality: new Quality({ bitrate: BITRATE }),
      frameRate: FPS,
    });
    // A probe that never answers must not hang the save button; treat it as "no".
    const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), PROBE_MS));
    return await Promise.race([probe, timeout]);
  } catch {
    return false;
  }
}

/** Settles like `p`, or rejects with the abort reason as soon as `signal` aborts. */
function unlessAborted<T>(p: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    p.then(
      (v) => {
        signal.removeEventListener('abort', onAbort);
        resolve(v);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });
}

/**
 * Encodes the whole story. Progress is reported after every frame; the caller's stall
 * watchdog (chain.ts, 10 s without progress) aborts `signal`, which abandons the
 * pending `add()` / `finalize()` and cancels the output.
 */
export async function encodeMp4(scene: Scene, onProgress: (p: number) => void, signal: AbortSignal): Promise<Blob> {
  const output = new Output({
    // 'in-memory' writes the moov box before the media data (fast start), which iOS Photos prefers.
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new BufferTarget(),
  });
  const source = new CanvasSource(scene.canvas, {
    codec: 'avc',
    quality: new Quality({ bitrate: BITRATE }),
  });
  output.addVideoTrack(source, { frameRate: FPS });
  try {
    await unlessAborted(output.start(), signal);
    const times = frameTimes(scene.total, FPS);
    for (let i = 0; i < times.length; i++) {
      scene.drawAt(times[i]);
      // Awaiting respects encoder backpressure; the frame is copied out of the canvas before this returns.
      await unlessAborted(source.add(times[i], 1 / FPS), signal);
      onProgress((i + 1) / times.length);
    }
    source.close();
    await unlessAborted(output.finalize(), signal);
  } catch (err) {
    // Not awaited: a stalled encoder may never finish cancelling, and the fallback shouldn't wait on it.
    if (output.state !== 'finalized' && output.state !== 'canceled') void output.cancel().catch(() => {});
    throw err;
  }
  const buffer = output.target.buffer;
  if (!buffer) throw new Error('encoder produced no data');
  return new Blob([buffer], { type: 'video/mp4' });
}

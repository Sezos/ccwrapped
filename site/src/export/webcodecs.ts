// Fast path: draw every frame offline and encode H.264 with WebCodecs through
// mediabunny, as fast as the encoder takes them. Frame i is timeline second i/30.
import { BufferTarget, CanvasSource, canEncodeVideo, Mp4OutputFormat, Output, Quality } from 'mediabunny';
import { H, W } from '../render/ops.js';
import { BITRATE, FPS, frameTimes } from './pick.js';
import type { Scene } from './scene.js';

export async function canEncodeAvc(): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  try {
    return await canEncodeVideo('avc', {
      width: W,
      height: H,
      quality: new Quality({ bitrate: BITRATE }),
      frameRate: FPS,
    });
  } catch {
    return false;
  }
}

export async function encodeMp4(scene: Scene, onProgress: (p: number) => void): Promise<Blob> {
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
    await output.start();
    const times = frameTimes(scene.total, FPS);
    for (let i = 0; i < times.length; i++) {
      scene.drawAt(times[i]);
      // Awaiting respects encoder backpressure; the frame is copied out of the canvas before this returns.
      await source.add(times[i], 1 / FPS);
      onProgress((i + 1) / times.length);
    }
    source.close();
    await output.finalize();
  } catch (err) {
    if (output.state !== 'finalized' && output.state !== 'canceled') await output.cancel().catch(() => {});
    throw err;
  }
  const buffer = output.target.buffer;
  if (!buffer) throw new Error('encoder produced no data');
  return new Blob([buffer], { type: 'video/mp4' });
}

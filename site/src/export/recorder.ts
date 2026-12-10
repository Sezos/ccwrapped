// Fallback 1: real-time capture. MediaRecorder records wall-clock time, so this is
// the one place a clock drives the frames: rAF maps elapsed wall time onto the
// timeline, and the clip takes as long to make as it lasts.
import { BITRATE, FPS, pickRecorderType } from './pick.js';
import type { Scene } from './scene.js';

/** The recorder type to use, or undefined when MediaRecorder or canvas capture is missing. */
export function recorderType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  if (typeof HTMLCanvasElement.prototype.captureStream !== 'function') return undefined;
  return pickRecorderType((t) => MediaRecorder.isTypeSupported(t));
}

const STOP_MS = 5_000;

export function recordVideo(scene: Scene, type: string, onProgress: (p: number) => void): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    scene.drawAt(0);
    const stream = scene.canvas.captureStream(FPS);
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITRATE });
    const chunks: Blob[] = [];
    let raf = 0;
    const stopTracks = (): void => {
      for (const track of stream.getTracks()) track.stop();
    };
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onerror = () => {
      cancelAnimationFrame(raf);
      stopTracks();
      reject(new Error('recording failed'));
    };
    recorder.onstop = () => {
      stopTracks();
      if (chunks.length === 0) reject(new Error('recording was empty'));
      else resolve(new Blob(chunks, { type: recorder.mimeType || type }));
    };

    let start = -1;
    const tick = (now: number): void => {
      if (start < 0) start = now;
      const sec = (now - start) / 1000;
      scene.drawAt(Math.min(sec, scene.total));
      onProgress(Math.min(1, sec / scene.total));
      if (sec >= scene.total) {
        recorder.stop();
        // If the recorder never reports that it stopped, give up so the PNG fallback can run.
        setTimeout(() => {
          stopTracks();
          reject(new Error('recorder did not stop'));
        }, STOP_MS);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    recorder.start(1000);
    raf = requestAnimationFrame(tick);
  });
}

// Pure parts of the video export: which path to take, which frames to draw, what
// to call the file. No browser APIs here, so they test in Node.

export type ExportPath = 'webcodecs' | 'recorder' | 'png';

export const FPS = 30;
export const BITRATE = 8_000_000;

/**
 * WebCodecs H.264 when the browser can encode it; else a real-time MediaRecorder
 * capture in any type it records; else a still PNG of the outro.
 */
export function pickExportPath(caps: { webcodecsAvc: boolean; mediaRecorderTypes: string[] }): ExportPath {
  if (caps.webcodecsAvc) return 'webcodecs';
  if (caps.mediaRecorderTypes.length > 0) return 'recorder';
  return 'png';
}

/** Timeline seconds of every frame: frame i sits at i/fps, for a clip `total` seconds long. */
export function frameTimes(total: number, fps: number): number[] {
  const n = Math.max(0, Math.round(total * fps));
  return Array.from({ length: n }, (_, i) => i / fps);
}

/** MediaRecorder types to try, best first: MP4 (Photos and Instagram take it as is), then WebM. */
export const RECORDER_TYPES = [
  'video/mp4;codecs=avc1.640028',
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
];

/** The first recorder type the browser supports, or undefined. */
export function pickRecorderType(isSupported: (type: string) => boolean): string | undefined {
  return RECORDER_TYPES.find((t) => isSupported(t));
}

export function extForMime(mime: string): 'mp4' | 'webm' | 'png' {
  if (mime.startsWith('video/mp4')) return 'mp4';
  if (mime.startsWith('image/png')) return 'png';
  return 'webm';
}

export function exportFileName(year: number, ext: string): string {
  return `ccwrapped-${year}.${ext}`;
}

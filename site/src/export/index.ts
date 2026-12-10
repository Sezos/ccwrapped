// Story → file. Tries the best path this browser has (WebCodecs MP4, then a
// real-time MediaRecorder clip, then a PNG of the outro) and falls through on failure.
import type { WrappedStats } from '@shared/types.js';
import { type ExportSession, runExport, type Visibility } from './chain.js';
import { exportFileName, extForMime } from './pick.js';
import { outroPng } from './png.js';
import { recorderType, recordVideo } from './recorder.js';
import { createScene, type ExportOptions } from './scene.js';
import { canEncodeAvc, encodeMp4 } from './webcodecs.js';

export { deliver, willShare } from './deliver.js';

const pageVisibility: Visibility = {
  hidden: () => document.hidden,
  onChange(cb) {
    document.addEventListener('visibilitychange', cb);
    return () => document.removeEventListener('visibilitychange', cb);
  },
};

/** For this page's lifetime: once WebCodecs fails or stalls, retries go straight to the fallback. */
const session: ExportSession = { webcodecsFailed: false };

export async function renderVideo(
  stats: WrappedStats,
  opts: ExportOptions & { onProgress: (p: number) => void; onFallback: () => void },
): Promise<File> {
  const scene = createScene(stats, opts);
  const blob = await runExport(
    {
      webcodecsAvc: session.webcodecsFailed ? false : await canEncodeAvc(),
      visibility: pageVisibility,
      recorderType: recorderType(),
      webcodecs: (onProgress, signal) => encodeMp4(scene, onProgress, signal),
      recorder: (type, onProgress) => recordVideo(scene, type, onProgress),
      png: () => outroPng(scene),
    },
    session,
    { onProgress: opts.onProgress, onFallback: opts.onFallback, log: (msg, err) => console.warn(msg, err) },
  );
  opts.onProgress(1);
  // Plain type without codec parameters: share targets match on it.
  const type = (blob.type || 'video/mp4').split(';')[0];
  return new File([blob], exportFileName(stats.year, extForMime(type)), { type });
}

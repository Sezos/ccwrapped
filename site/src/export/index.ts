// Story → file. Picks the best path this browser has: WebCodecs MP4, a real-time
// MediaRecorder clip, or a PNG of the outro.
import type { WrappedStats } from '@shared/types.js';
import { exportFileName, extForMime, pickExportPath } from './pick.js';
import { outroPng } from './png.js';
import { recorderType, recordVideo } from './recorder.js';
import { createScene, type ExportOptions } from './scene.js';
import { canEncodeAvc, encodeMp4 } from './webcodecs.js';

export { canShareFile, deliver } from './deliver.js';

export async function renderVideo(
  stats: WrappedStats,
  opts: ExportOptions & { onProgress: (p: number) => void },
): Promise<File> {
  const recType = recorderType();
  const path = pickExportPath({
    webcodecsAvc: await canEncodeAvc(),
    mediaRecorderTypes: recType ? [recType] : [],
  });
  const scene = createScene(stats, opts);
  let blob: Blob;
  if (path === 'webcodecs') blob = await encodeMp4(scene, opts.onProgress);
  else if (path === 'recorder' && recType) blob = await recordVideo(scene, recType, opts.onProgress);
  else blob = await outroPng(scene);
  opts.onProgress(1);
  // Plain type without codec parameters: share targets match on it.
  const type = (blob.type || 'video/mp4').split(';')[0];
  return new File([blob], exportFileName(stats.year, extForMime(type)), { type });
}

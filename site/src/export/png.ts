// Fallback 2: no video encoder at all, so save the finished outro card as a PNG.
import type { Scene } from './scene.js';

export function outroPng(scene: Scene): Promise<Blob> {
  scene.drawSlide(scene.lastIndex, 1);
  return new Promise<Blob>((resolve, reject) => {
    scene.canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('could not make the image'))), 'image/png');
  });
}

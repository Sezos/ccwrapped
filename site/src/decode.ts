import { fromBase64Url, PayloadError, unpack } from '@shared/payload.js';
import type { WrappedStats } from '@shared/types.js';

/** Decompressed JSON is a few hundred bytes; anything past this is not ours. */
export const MAX_JSON_BYTES = 16 * 1024;

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_JSON_BYTES) {
        await reader.cancel().catch(() => {});
        throw new PayloadError('payload too large');
      }
      chunks.push(value);
    }
  } catch (e) {
    if (e instanceof PayloadError) throw e;
    throw new PayloadError('payload is not valid compressed data');
  }
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

/** iOS before 16.4 and older desktop browsers can't inflate deflate-raw. */
function canInflateRaw(): boolean {
  try {
    return typeof DecompressionStream === 'function' && new DecompressionStream('deflate-raw') !== null;
  } catch {
    return false;
  }
}

/** Decodes the part after `#` into stats. Throws only PayloadError (see its `kind`). */
export async function decodeFragment(hash: string): Promise<WrappedStats> {
  const payload = hash.startsWith('#') ? hash.slice(1) : hash;
  if (payload.length === 0) throw new PayloadError('empty payload');
  if (!canInflateRaw()) throw new PayloadError('this browser cannot inflate deflate-raw', 'old-browser');
  try {
    const json = new TextDecoder('utf-8', { fatal: true }).decode(await inflateRaw(fromBase64Url(payload)));
    return unpack(JSON.parse(json));
  } catch (e) {
    if (e instanceof PayloadError) throw e;
    throw new PayloadError('invalid payload');
  }
}

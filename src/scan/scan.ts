import { createReadStream } from 'node:fs';
import { Accumulator, type AccumulatorOptions, type TranscriptStats } from './accumulate.js';
import { listTranscriptFiles } from './files.js';
import { parseRecord } from './record.js';

export type { TranscriptDay, TranscriptStats } from './accumulate.js';
export { Accumulator } from './accumulate.js';
export { listTranscriptFiles } from './files.js';

const CONCURRENCY = 8;

const NEEDLES = [Buffer.from('"type":"user"'), Buffer.from('"type":"assistant"')];
const NL = 0x0a;

function feed(line: Buffer, acc: Accumulator): void {
  // Byte pre-filter: skip decoding lines that cannot be user/assistant records.
  if (!NEEDLES.some((n) => line.includes(n))) return;
  const r = parseRecord(line.toString('utf8'));
  if (r) acc.add(r);
}

/** Splits the byte stream on newlines by hand so skipped lines are never decoded to strings. */
async function scanFile(file: string, acc: Accumulator): Promise<void> {
  let carry: Buffer[] = [];
  try {
    for await (const chunk of createReadStream(file) as AsyncIterable<Buffer>) {
      let start = 0;
      for (let i = chunk.indexOf(NL, start); i !== -1; i = chunk.indexOf(NL, start)) {
        carry.push(chunk.subarray(start, i));
        feed(carry.length === 1 ? (carry[0] as Buffer) : Buffer.concat(carry), acc);
        carry = [];
        start = i + 1;
      }
      if (start < chunk.length) carry.push(chunk.subarray(start));
    }
    if (carry.length > 0) feed(Buffer.concat(carry), acc);
  } catch {
    // unreadable file: keep what we have
  }
}

export async function scanTranscripts(projectsDir: string, o: AccumulatorOptions): Promise<TranscriptStats> {
  const acc = new Accumulator(o);
  const files = await listTranscriptFiles(projectsDir, new Date(o.year, 0, 1));
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < files.length) {
      const file = files[next++];
      if (file !== undefined) await scanFile(file, acc);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker));
  return acc.result();
}

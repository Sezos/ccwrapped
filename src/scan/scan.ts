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

/** Yields each line as bytes, split by hand so skipped lines are never decoded to strings. Swallows only read errors. */
async function* readLines(file: string): AsyncGenerator<Buffer> {
  let carry: Buffer[] = [];
  try {
    for await (const chunk of createReadStream(file) as AsyncIterable<Buffer>) {
      let start = 0;
      for (let i = chunk.indexOf(NL, start); i !== -1; i = chunk.indexOf(NL, start)) {
        carry.push(chunk.subarray(start, i));
        yield carry.length === 1 ? (carry[0] as Buffer) : Buffer.concat(carry);
        carry = [];
        start = i + 1;
      }
      if (start < chunk.length) carry.push(chunk.subarray(start));
    }
  } catch {
    return; // unreadable file: keep what we have
  }
  if (carry.length > 0) yield Buffer.concat(carry);
}

async function scanFile(file: string, acc: Accumulator): Promise<void> {
  for await (const line of readLines(file)) feed(line, acc);
}

/** `onProgress(done, total)` is called after each transcript file is read. */
export async function scanTranscripts(
  projectsDir: string,
  o: AccumulatorOptions,
  onProgress?: (done: number, total: number) => void,
): Promise<TranscriptStats> {
  if (o.timeZone !== undefined) {
    try {
      new Intl.DateTimeFormat('en-CA', { timeZone: o.timeZone });
    } catch {
      throw new Error(`Invalid time zone: ${o.timeZone}`);
    }
  }
  const acc = new Accumulator(o);
  // One day before local Jan 1 covers offsets between the machine's zone and o.timeZone.
  const files = await listTranscriptFiles(projectsDir, new Date(o.year, 0, 0));
  let next = 0;
  let done = 0;
  const worker = async (): Promise<void> => {
    while (next < files.length) {
      const file = files[next++];
      if (file === undefined) continue;
      await scanFile(file, acc);
      onProgress?.(++done, files.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker));
  return acc.result();
}

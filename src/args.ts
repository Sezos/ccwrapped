import { parseArgs } from 'node:util';

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UsageError';
  }
}

export interface CliOptions {
  year?: number;
  hideProjects: boolean;
  open: boolean;
  json: boolean;
  qr: boolean;
  help: boolean;
  version: boolean;
}

export function parseCliArgs(argv: string[]): CliOptions {
  let parsed: ReturnType<typeof parse>;
  try {
    parsed = parse(argv);
  } catch (e) {
    throw new UsageError(e instanceof Error ? e.message : String(e));
  }
  const { values, positionals } = parsed;
  if (positionals.length > 0) throw new UsageError(`Unexpected argument '${positionals[0]}'.`);
  let year: number | undefined;
  if (values.year !== undefined) {
    if (!/^\d{4}$/.test(values.year)) throw new UsageError('--year needs a four-digit year, like 2026.');
    year = Number(values.year);
  }
  return {
    year,
    hideProjects: Boolean(values['hide-projects']),
    open: Boolean(values.open),
    json: Boolean(values.json),
    qr: !values['no-qr'],
    help: Boolean(values.help),
    version: Boolean(values.version),
  };
}

function parse(argv: string[]) {
  return parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      year: { type: 'string' },
      'hide-projects': { type: 'boolean' },
      open: { type: 'boolean' },
      json: { type: 'boolean' },
      'no-qr': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
}

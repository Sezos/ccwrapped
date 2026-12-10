// Shared with the browser site: no node: imports here.

const MS_PER_DAY = 86_400_000;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone?: string): Intl.DateTimeFormat {
  const key = timeZone ?? '';
  let fmt = formatters.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(key, fmt);
  }
  return fmt;
}

function parts(d: Date, timeZone?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of formatter(timeZone).formatToParts(d)) out[p.type] = p.value;
  return out;
}

/** Local calendar day as YYYY-MM-DD in the given time zone (default: system). */
export function dayKey(d: Date, timeZone?: string): string {
  const p = parts(d, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Local hour of day, 0-23. */
export function localHour(d: Date, timeZone?: string): number {
  return Number(parts(d, timeZone).hour) % 24;
}

function utcMs(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Zero-based day of the year (Jan 1 = 0). */
export function dayOfYear(key: string): number {
  const year = Number(key.slice(0, 4));
  return Math.round((utcMs(key) - Date.UTC(year, 0, 1)) / MS_PER_DAY);
}

/** Inverse of dayOfYear for a given year. */
export function keyFromDayOfYear(year: number, doy: number): string {
  return new Date(Date.UTC(year, 0, 1) + doy * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Add n (possibly negative) days to a YYYY-MM-DD key. */
export function addDays(key: string, n: number): string {
  return new Date(utcMs(key) + n * MS_PER_DAY).toISOString().slice(0, 10);
}

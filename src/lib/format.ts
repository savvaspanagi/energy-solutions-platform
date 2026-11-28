/**
 * Browser- and server-safe formatting helpers (Intl only; no heavy date libraries).
 * All presentation uses the market time zone (Europe/Nicosia); storage is UTC.
 */
export const MARKET_TZ = 'Europe/Nicosia';

const dtf = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: MARKET_TZ, ...opts });

const timeFmt = dtf({ hour: '2-digit', minute: '2-digit', hour12: false });
const dateTimeFmt = dtf({ year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' });
const longDateFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const shortDateFmt = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: 'short', day: '2-digit', timeZone: 'UTC' });

/** "HH:mm" local time of a UTC ISO instant. */
export function localTime(utcIso: string): string {
  return timeFmt.format(new Date(utcIso));
}

/** "28 Nov 2026, 08:00 EET" */
export function localDateTime(utcIso: string | null | undefined): string {
  if (!utcIso) return '—';
  return dateTimeFmt.format(new Date(utcIso));
}

/** Long label for a local calendar date string "YYYY-MM-DD". */
export function longDate(date: string): string {
  return longDateFmt.format(new Date(`${date}T00:00:00Z`));
}

export function shortDate(date: string): string {
  return shortDateFmt.format(new Date(`${date}T00:00:00Z`));
}

/** UTC offset label for an instant in the market time zone, e.g. "UTC+02:00". */
export function utcOffsetLabel(utcIso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: MARKET_TZ, timeZoneName: 'longOffset' }).formatToParts(new Date(utcIso));
  const tz = parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
  return tz.replace('GMT', 'UTC') || 'UTC';
}

export function num(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function pct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${(value * 100).toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;
}

/** Today's local date (YYYY-MM-DD) in the market time zone. */
export function todayInMarket(now: Date = new Date()): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: MARKET_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return p; // en-CA formats as YYYY-MM-DD
}

/** Add days to a YYYY-MM-DD string (calendar arithmetic, tz-independent). */
export function addDaysIso(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const naiveParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: MARKET_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/**
 * Wall-clock local time "YYYY-MM-DD HH:mm" for chart axes (Plotly has no time-zone support).
 * Note: on the autumn DST day one local hour repeats; tooltips therefore also show the offset.
 */
export function localNaive(utcIso: string): string {
  const p = Object.fromEntries(naiveParts.formatToParts(new Date(utcIso)).map((x) => [x.type, x.value]));
  const hour = p.hour === '24' ? '00' : p.hour;
  return `${p.year}-${p.month}-${p.day} ${hour}:${p.minute}`;
}

/** Local date "YYYY-MM-DD" of a UTC instant in the market time zone. */
export function localDateOf(utcIso: string): string {
  return localNaive(utcIso).slice(0, 10);
}

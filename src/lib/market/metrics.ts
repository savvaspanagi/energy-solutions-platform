/**
 * Forecast error metrics. Pure functions shared by build-time scripts, tests and dashboards.
 *
 * Conventions:
 *  - error = forecast − actual (positive bias ⇒ over-forecasting).
 *  - Pairs where either value is null/NaN are excluded and counted in `n_missing`.
 *  - MAPE is deliberately NOT provided: Cyprus DAM prices can be zero or near zero.
 */

export interface Metrics {
  n: number;
  n_missing: number;
  mae: number | null;
  rmse: number | null;
  mbe: number | null;
  r2: number | null;
  medae: number | null;
}

export type Num = number | null | undefined;

const ok = (v: Num): v is number => typeof v === 'number' && Number.isFinite(v);

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function computeMetrics(forecast: Num[], actual: Num[]): Metrics {
  if (forecast.length !== actual.length) throw new Error('forecast and actual must have equal length');
  const f: number[] = [];
  const a: number[] = [];
  let missing = 0;
  for (let i = 0; i < forecast.length; i++) {
    const fi = forecast[i];
    const ai = actual[i];
    if (ok(fi) && ok(ai)) {
      f.push(fi);
      a.push(ai);
    } else missing += 1;
  }
  const n = f.length;
  if (n === 0) return { n: 0, n_missing: missing, mae: null, rmse: null, mbe: null, r2: null, medae: null };
  let sumAbs = 0;
  let sumSq = 0;
  let sumErr = 0;
  let sumA = 0;
  const abs: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const e = f[i] - a[i];
    abs[i] = Math.abs(e);
    sumAbs += abs[i];
    sumSq += e * e;
    sumErr += e;
    sumA += a[i];
  }
  const meanA = sumA / n;
  let ssTot = 0;
  for (let i = 0; i < n; i++) ssTot += (a[i] - meanA) ** 2;
  return {
    n,
    n_missing: missing,
    mae: sumAbs / n,
    rmse: Math.sqrt(sumSq / n),
    mbe: sumErr / n,
    r2: ssTot > 0 ? 1 - sumSq / ssTot : null,
    medae: median(abs),
  };
}

/**
 * Skill score relative to a baseline: 1 − MAE_model / MAE_baseline.
 * Must be computed on the SAME evaluated pairs (common intersection) for both models.
 */
export function maeSkill(modelMae: number | null, baselineMae: number | null): number | null {
  if (modelMae === null || baselineMae === null || baselineMae === 0) return null;
  return 1 - modelMae / baselineMae;
}

/** Indices where every series has a finite value (fair intersection for model comparison). */
export function commonIndices(...series: Num[][]): number[] {
  if (series.length === 0) return [];
  const len = series[0].length;
  const out: number[] = [];
  for (let i = 0; i < len; i++) if (series.every((s) => ok(s[i]))) out.push(i);
  return out;
}

export function pick<T>(values: T[], idx: number[]): T[] {
  return idx.map((i) => values[i]);
}

/** Group indices by key and compute metrics per group. */
export function metricsByGroup(
  keys: (string | number)[],
  forecast: Num[],
  actual: Num[],
): Map<string | number, Metrics> {
  const groups = new Map<string | number, number[]>();
  keys.forEach((k, i) => {
    const g = groups.get(k);
    if (g) g.push(i);
    else groups.set(k, [i]);
  });
  const out = new Map<string | number, Metrics>();
  for (const [k, idx] of groups) out.set(k, computeMetrics(pick(forecast, idx), pick(actual, idx)));
  return out;
}

/** Histogram of values with fixed bin width; returns bin centres and counts. */
export function histogram(values: number[], binWidth: number): { centres: number[]; counts: number[] } {
  if (values.length === 0) return { centres: [], counts: [] };
  const min = Math.floor(Math.min(...values) / binWidth) * binWidth;
  const max = Math.ceil(Math.max(...values) / binWidth) * binWidth;
  const nBins = Math.max(1, Math.round((max - min) / binWidth));
  const counts = new Array(nBins).fill(0);
  for (const v of values) {
    let b = Math.floor((v - min) / binWidth);
    if (b >= nBins) b = nBins - 1;
    counts[b] += 1;
  }
  return { centres: counts.map((_, i) => min + (i + 0.5) * binWidth), counts };
}

export interface DailyErrors {
  date: string;
  forecast: Num[];
  actual: Num[];
}

/**
 * Rolling metrics over a calendar-day window ending on each day (inclusive), pooling
 * interval-level errors. Days must be sorted ascending; non-evaluated days contribute nothing.
 */
export function rollingMetrics(days: DailyErrors[], windowDays: number): { date: string; metrics: Metrics }[] {
  const out: { date: string; metrics: Metrics }[] = [];
  const toMs = (d: string) => Date.parse(`${d}T00:00:00Z`);
  for (let i = 0; i < days.length; i++) {
    const endMs = toMs(days[i].date);
    const startMs = endMs - (windowDays - 1) * 86400000;
    const f: Num[] = [];
    const a: Num[] = [];
    for (let j = i; j >= 0 && toMs(days[j].date) >= startMs; j--) {
      f.push(...days[j].forecast);
      a.push(...days[j].actual);
    }
    out.push({ date: days[i].date, metrics: computeMetrics(f, a) });
  }
  return out;
}

/** Cumulative (expanding-window) metrics. */
export function cumulativeMetrics(days: DailyErrors[]): { date: string; metrics: Metrics }[] {
  const f: Num[] = [];
  const a: Num[] = [];
  return days.map((d) => {
    f.push(...d.forecast);
    a.push(...d.actual);
    return { date: d.date, metrics: computeMetrics(f, a) };
  });
}

export type Season = 'Winter' | 'Spring' | 'Summer' | 'Autumn';
/** Meteorological seasons (Northern Hemisphere) by month 1–12. */
export function seasonOfMonth(month: number): Season {
  if (month === 12 || month <= 2) return 'Winter';
  if (month <= 5) return 'Spring';
  if (month <= 8) return 'Summer';
  return 'Autumn';
}

/**
 * Canonical hashing of forecast values (Node only). The hash pins the published numbers so
 * that any later modification of a published forecast is detectable.
 */
import { createHash } from 'node:crypto';
import type { ForecastFile } from './schemas';

type IntervalLike = ForecastFile['intervals'][number];

/** Canonical, key-ordered serialisation of forecast intervals. */
export function canonicalIntervals(intervals: IntervalLike[]): string {
  const rows = intervals.map((iv) => [
    iv.period,
    iv.delivery_start_utc,
    iv.delivery_end_utc,
    iv.price,
    iv.p10 ?? null,
    iv.p50 ?? null,
    iv.p90 ?? null,
  ]);
  return JSON.stringify(rows);
}

export function sha256(text: string | Buffer): string {
  return createHash('sha256').update(text).digest('hex');
}

export function valuesSha256(intervals: IntervalLike[]): string {
  return sha256(canonicalIntervals(intervals));
}

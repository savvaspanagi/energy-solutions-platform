import { deliveryIntervals } from '../src/lib/time/intervals';
import { valuesSha256 } from '../src/lib/market/hash';
import { makeForecastId } from '../src/lib/market/versioning';
import type { ActualsFile, ForecastFile, LedgerEvent } from '../src/lib/market/schemas';

export function makeForecast(date: string, revision = 1, over: Partial<ForecastFile> = {}, price = (i: number) => 100 + i): ForecastFile {
  const intervals = deliveryIntervals(date).map((iv, i) => ({ ...iv, price: price(i), p10: price(i) - 10, p50: price(i), p90: price(i) + 10 }));
  const f: ForecastFile = {
    schema_version: '1.0.0',
    data_mode: 'production',
    record_type: 'forecast',
    forecast_id: makeForecastId(date, revision),
    revision,
    market: 'CY-DAM',
    delivery_date: date,
    timezone: 'Europe/Nicosia',
    interval_minutes: 30,
    unit: 'EUR/MWh',
    product: { id: 'd1-0800', label: 'D-1 08:00', target_issue_local: '08:00', day_offset: -1 },
    role: 'operational',
    model: { model_id: 'lgbm', model_version: '1.0.0' },
    timestamps: { data_cutoff_utc: '2026-06-14T05:00:00Z', generated_at_utc: '2026-06-14T05:07:00Z' },
    provenance: { source_repository: null, source_commit: null, artifact_sha256: null, pipeline_run_url: null, feature_vintage: null },
    values_sha256: '',
    intervals,
    ...over,
  };
  f.values_sha256 = valuesSha256(f.intervals);
  return f;
}

export function makeActuals(date: string, price = (i: number) => 100 + i, over: Partial<ActualsFile['publication']> = {}): ActualsFile {
  return {
    schema_version: '1.0.0',
    data_mode: 'production',
    record_type: 'actuals',
    market: 'CY-DAM',
    delivery_date: date,
    timezone: 'Europe/Nicosia',
    interval_minutes: 30,
    unit: 'EUR/MWh',
    source: { organisation: 'TSOC', report: 'DAM daily activity report', url: 'https://tsoc.org.cy/' },
    publication: { official_published_at_utc: null, official_timestamp_evidence: null, first_observed_at_utc: '2026-06-14T11:10:00Z', retrieved_at_utc: '2026-06-14T11:11:00Z', ...over },
    status: 'final',
    revision: 1,
    intervals: deliveryIntervals(date).map((iv, i) => ({ ...iv, price: price(i) })),
  };
}

let seq = 0;
export function resetSeq() {
  seq = 0;
}
export function published(f: ForecastFile, at: string): LedgerEvent {
  seq += 1;
  return { event_id: `evt-${String(seq).padStart(6, '0')}`, sequence: seq, forecast_id: f.forecast_id, recorded_at_utc: at, type: 'published', values_sha256: f.values_sha256, public_url: null };
}
export function verified(f: ForecastFile, at: string, kind: 'github_pages_deployment' | 'git_commit' | 'self_reported' | 'http_fetch_check' = 'github_pages_deployment'): LedgerEvent {
  seq += 1;
  return {
    event_id: `evt-${String(seq).padStart(6, '0')}`,
    sequence: seq,
    forecast_id: f.forecast_id,
    recorded_at_utc: at,
    type: 'verified',
    verified_public_at_utc: at,
    evidence: [{ kind, observed_at_utc: at, url: null }],
  };
}

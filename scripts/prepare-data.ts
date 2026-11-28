/**
 * Validates source artifacts and prepares the public datasets served under
 * <base>/data/cyprus-dam/v1/. Runs before every `astro dev` / `astro build`.
 *
 *   DATA_MODE=demo        → regenerate deterministic demo data into .demo-data/ and use it
 *   DATA_MODE=production  → use data/cyprus-dam/ (genuine artifacts)
 *
 * Flags: --validate-only (no output written)
 */
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DateTime } from 'luxon';
import { market } from '../src/config/market';
import { loadAndValidate } from './lib/validate';
import { writeDemo } from './generate-demo-data';
import { buildLiveDays } from '../src/lib/market/live';
import { computeMetrics } from '../src/lib/market/metrics';
import { derivePublicationStates } from '../src/lib/market/eligibility';
import { toCsv } from '../src/lib/market/csv';
import { addDays, todayLocal, toUtcIso } from '../src/lib/time/intervals';
import type { ActualsIndexEntry, ForecastIndex, ForecastIndexEntry, LiveDataset, Manifest } from '../src/lib/market/public-types';
import type { StatusFile } from '../src/lib/market/schemas';

const validateOnly = process.argv.includes('--validate-only');
const mode = market.dataMode;
const SV = '1.0.0';
const OUT = 'public/data/cyprus-dam/v1';
const nowIso = toUtcIso(DateTime.utc());

const sourceDir = mode === 'demo' ? '.demo-data/cyprus-dam' : 'data/cyprus-dam';
if (mode === 'demo') writeDemo(sourceDir);

const { artifacts: a, errors, warnings } = loadAndValidate(sourceDir, mode);
for (const w of warnings) console.warn(`⚠ ${w}`);
if (errors.length) {
  console.error(`✖ Data validation failed (${errors.length} problem${errors.length > 1 ? 's' : ''}) in ${sourceDir}:`);
  for (const e of errors.slice(0, 50)) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`✔ Validated ${mode.toUpperCase()} data in ${sourceDir}: ${a.forecasts.length} forecasts, ${a.actuals.length} actual days, ${a.ledger?.events.length ?? 0} ledger events.`);
if (validateOnly) process.exit(0);

rmSync(OUT, { recursive: true, force: true });
const files: Record<string, string> = {};
const write = (rel: string, data: unknown, label?: string) => {
  const p = join(OUT, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data));
  if (label) files[label] = rel;
};
const copy = (fromRel: string, toRel: string) => {
  const p = join(OUT, toRel);
  mkdirSync(dirname(p), { recursive: true });
  copyFileSync(join(sourceDir, fromRel), p);
};

/* ---------- status ---------- */
const status: StatusFile =
  a.status ??
  ({
    schema_version: SV,
    data_mode: mode,
    record_type: 'operational_status',
    generated_at_utc: nowIso,
    pipeline: { state: 'not_active', last_successful_update_utc: null, last_attempt_utc: null, message: 'Forecasting automation has not been activated yet.' },
    live_tracking_start_date: null,
    selection_policy: 'first_eligible_operational',
  } satisfies StatusFile);
write('status.json', status, 'status');

/* ---------- live evaluation ---------- */
const forecasts = a.forecasts.map((f) => f.file);
const actuals = a.actuals.map((x) => x.file);
const live = buildLiveDays({
  forecasts,
  actuals,
  ledgerEvents: a.ledger?.events ?? [],
  runs: a.runs?.runs ?? [],
  trackingStartDate: status.live_tracking_start_date,
  gateClosure: market.gateClosure,
  horizonDate: addDays(todayLocal(market.timezone), 1),
});
const liveDataset: LiveDataset = {
  schema_version: SV,
  data_mode: mode,
  generated_at_utc: nowIso,
  selection_policy: 'first_eligible_operational',
  tracking_start_date: status.live_tracking_start_date,
  tracking_end_date: live.trackingEndDate,
  days: live.days,
};
write('evaluation/live/dataset.json', liveDataset, 'live_dataset');

/* ---------- forecasts ---------- */
const pubStates = derivePublicationStates(a.ledger?.events ?? []);
const actualsByDate = new Map(actuals.map((x) => [x.delivery_date, x]));
const index: ForecastIndexEntry[] = [];
for (const { file: f, rel } of a.forecasts) {
  copy(rel, rel);
  const csvRel = rel.replace(/\.json$/, '.csv');
  const act = actualsByDate.get(f.delivery_date);
  const actualByStart = new Map(act?.intervals.map((iv) => [iv.delivery_start_utc, iv.price]) ?? []);
  write(
    csvRel,
    toCsv(
      ['forecast_id', 'delivery_date', 'period', 'delivery_start_utc', 'delivery_end_utc', 'local_start', 'predicted_price_eur_mwh', 'p10', 'p50', 'p90', 'actual_price_eur_mwh', 'model_id', 'model_version', 'data_mode'],
      f.intervals.map((iv) => [
        f.forecast_id,
        f.delivery_date,
        iv.period,
        iv.delivery_start_utc,
        iv.delivery_end_utc,
        DateTime.fromISO(iv.delivery_start_utc, { zone: 'utc' }).setZone(market.timezone).toISO({ suppressMilliseconds: true }),
        iv.price,
        iv.p10 ?? null,
        iv.p50 ?? null,
        iv.p90 ?? null,
        actualByStart.get(iv.delivery_start_utc) ?? null,
        f.model.model_id,
        f.model.model_version,
        mode,
      ]),
    ),
  );
  const prices = f.intervals.map((iv) => iv.price);
  const m = act ? computeMetrics(prices, f.intervals.map((iv) => actualByStart.get(iv.delivery_start_utc) ?? null)) : null;
  const elig = live.eligibility.get(f.forecast_id)!;
  const pub = pubStates.get(f.forecast_id);
  index.push({
    forecast_id: f.forecast_id,
    revision: f.revision,
    delivery_date: f.delivery_date,
    product_id: f.product.id,
    product_label: f.product.label,
    role: f.role,
    model_id: f.model.model_id,
    model_version: f.model.model_version,
    data_cutoff_utc: f.timestamps.data_cutoff_utc,
    generated_at_utc: f.timestamps.generated_at_utc,
    values_sha256: f.values_sha256,
    interval_count: f.intervals.length,
    has_intervals: f.intervals.some((iv) => iv.p10 != null && iv.p90 != null),
    publication_status: pub?.status ?? 'not_published',
    verified_public_at_utc: pub?.verified_public_at_utc ?? null,
    live_eligibility: elig.status,
    live_eligibility_reasons: elig.reasons,
    selected_for_live: live.selected.has(f.forecast_id),
    actuals_available: !!act,
    mae: m?.mae ?? null,
    rmse: m?.rmse ?? null,
    mbe: m?.mbe ?? null,
    avg_price: prices.reduce((x, y) => x + y, 0) / prices.length,
    min_price: Math.min(...prices),
    max_price: Math.max(...prices),
    files: { json: rel, csv: csvRel },
    url: `cyprus-market/archive/${f.forecast_id}/`,
  });
}
index.sort((x, y) => y.delivery_date.localeCompare(x.delivery_date) || y.revision - x.revision);
const forecastIndex: ForecastIndex = { schema_version: SV, data_mode: mode, generated_at_utc: nowIso, forecasts: index };
write('forecasts/index.json', forecastIndex, 'forecast_index');
write(
  'forecasts/index.csv',
  toCsv(
    ['forecast_id', 'delivery_date', 'revision', 'product', 'role', 'model_id', 'model_version', 'data_cutoff_utc', 'generated_at_utc', 'publication_status', 'verified_public_at_utc', 'live_eligibility', 'selected_for_live', 'mae', 'rmse', 'mbe', 'values_sha256', 'data_mode'],
    index.map((e) => [e.forecast_id, e.delivery_date, e.revision, e.product_label, e.role, e.model_id, e.model_version, e.data_cutoff_utc, e.generated_at_utc, e.publication_status, e.verified_public_at_utc, e.live_eligibility, String(e.selected_for_live), e.mae, e.rmse, e.mbe, e.values_sha256, mode]),
  ),
);

// "Latest" = newest delivery date, then the latest OPERATIONAL revision for that date.
const latest = index.filter((e) => e.role === 'operational').sort((x, y) => y.delivery_date.localeCompare(x.delivery_date) || y.revision - x.revision)[0];
write('forecasts/latest.json', { schema_version: SV, data_mode: mode, generated_at_utc: nowIso, forecast_id: latest?.forecast_id ?? null, file: latest?.files.json ?? null }, 'latest_forecast');

/* ---------- actuals ---------- */
const actualsIndex: ActualsIndexEntry[] = [];
for (const { file: x, rel } of a.actuals) {
  copy(rel, rel);
  write(
    rel.replace(/\.json$/, '.csv'),
    toCsv(['delivery_date', 'period', 'delivery_start_utc', 'delivery_end_utc', 'price_eur_mwh', 'status', 'data_mode'], x.intervals.map((iv) => [x.delivery_date, iv.period, iv.delivery_start_utc, iv.delivery_end_utc, iv.price, x.status, mode])),
  );
  actualsIndex.push({ delivery_date: x.delivery_date, status: x.status, first_observed_at_utc: x.publication.first_observed_at_utc, official_published_at_utc: x.publication.official_published_at_utc, file: rel });
}
actualsIndex.sort((x, y) => x.delivery_date.localeCompare(y.delivery_date));
write('actuals/index.json', { schema_version: SV, data_mode: mode, generated_at_utc: nowIso, days: actualsIndex }, 'actuals_index');

/* ---------- pass-through artifacts ---------- */
write('publications/ledger.json', a.ledger ?? { schema_version: SV, data_mode: mode, record_type: 'publication_ledger', events: [] }, 'publication_ledger');
write('operations/runs.json', a.runs ?? { schema_version: SV, data_mode: mode, record_type: 'operational_runs', runs: [] }, 'operational_runs');
write('models/registry.json', a.registry ?? { schema_version: SV, data_mode: mode, record_type: 'model_registry', models: [] }, 'model_registry');
write('evaluation/offline/index.json', a.offlineIndex ?? { schema_version: SV, data_mode: mode, record_type: 'offline_evaluation_index', experiments: [] }, 'offline_index');
for (const [, p] of a.offlinePredictions) write(`evaluation/offline/${p.file.experiment_id}.json`, p.raw);
write(
  'market/timeseries.json',
  a.timeseries ?? { schema_version: SV, data_mode: mode, record_type: 'market_timeseries', indicators: [], delivery_start_utc: [], values: {} },
  'market_timeseries',
);

const manifest: Manifest = {
  schema_version: SV,
  data_mode: mode,
  generated_at_utc: nowIso,
  build: { source_dir: sourceDir, demo_generated_for: mode === 'demo' ? nowIso : null },
  counts: { forecasts: a.forecasts.length, actual_days: a.actuals.length, ledger_events: a.ledger?.events.length ?? 0, offline_experiments: a.offlineIndex?.experiments.length ?? 0 },
  files,
};
write('manifest.json', manifest);
if (!existsSync(OUT)) throw new Error('output not written');
console.log(`✔ Prepared public datasets in ${OUT} (mode: ${mode}).`);

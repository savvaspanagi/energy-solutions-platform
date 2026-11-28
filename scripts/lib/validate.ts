/**
 * Loads and validates source artifacts (demo or production) from a directory laid out as
 * documented in docs/data_contract.md. Returns typed artifacts and a list of errors.
 * Nothing is published when errors are present.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { ZodType } from 'zod';
import {
  actualsFile,
  forecastFile,
  ledgerFile,
  marketTimeseriesFile,
  modelRegistryFile,
  offlineIndexFile,
  offlinePredictionsFile,
  runsFile,
  statusFile,
  type ActualsFile,
  type ForecastFile,
  type LedgerFile,
  type MarketTimeseriesFile,
  type ModelRegistryFile,
  type OfflineIndexFile,
  type OfflinePredictionsFile,
  type RunsFile,
  type StatusFile,
} from '../../src/lib/market/schemas';
import { valuesSha256 } from '../../src/lib/market/hash';
import { actualsPath, checkRevisionIntegrity, forecastPath } from '../../src/lib/market/versioning';
import type { DataMode } from '../../src/config/market';

export interface SourceArtifacts {
  registry: ModelRegistryFile | null;
  forecasts: { file: ForecastFile; raw: string; rel: string }[];
  actuals: { file: ActualsFile; raw: string; rel: string }[];
  ledger: LedgerFile | null;
  runs: RunsFile | null;
  status: StatusFile | null;
  offlineIndex: OfflineIndexFile | null;
  offlinePredictions: Map<string, { file: OfflinePredictionsFile; raw: string }>;
  timeseries: MarketTimeseriesFile | null;
}

export function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.json')) out.push(p);
  }
  return out.sort();
}

function formatZod(rel: string, err: { issues: { path: PropertyKey[]; message: string }[] }): string[] {
  return err.issues.slice(0, 8).map((i) => `${rel}: ${i.path.map(String).join('.') || '(root)'} — ${i.message}`);
}

export function loadAndValidate(root: string, expectedMode: DataMode): { artifacts: SourceArtifacts; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const art: SourceArtifacts = {
    registry: null,
    forecasts: [],
    actuals: [],
    ledger: null,
    runs: null,
    status: null,
    offlineIndex: null,
    offlinePredictions: new Map(),
    timeseries: null,
  };

  function parse<T>(abs: string, schema: ZodType<T>): { file: T; raw: string } | null {
    const rel = relative(root, abs);
    let raw: string;
    let json: unknown;
    try {
      raw = readFileSync(abs, 'utf8');
      json = JSON.parse(raw);
    } catch (e) {
      errors.push(`${rel}: invalid JSON (${(e as Error).message})`);
      return null;
    }
    const res = schema.safeParse(json);
    if (!res.success) {
      errors.push(...formatZod(rel, res.error as any));
      return null;
    }
    const mode = (res.data as any).data_mode;
    if (mode !== expectedMode) errors.push(`${rel}: data_mode "${mode}" does not match build mode "${expectedMode}" (demo and production data must never be mixed)`);
    return { file: res.data, raw };
  }
  const optional = <T>(rel: string, schema: ZodType<T>) => {
    const abs = join(root, rel);
    return existsSync(abs) ? parse(abs, schema)?.file ?? null : null;
  };

  art.registry = optional('models/registry.json', modelRegistryFile);
  art.ledger = optional('publications/ledger.json', ledgerFile);
  art.runs = optional('operations/runs.json', runsFile);
  art.status = optional('operations/status.json', statusFile);
  art.offlineIndex = optional('evaluation/offline/index.json', offlineIndexFile);
  art.timeseries = optional('market/timeseries.json', marketTimeseriesFile);

  for (const abs of walk(join(root, 'forecasts'))) {
    const rel = relative(root, abs);
    const r = parse(abs, forecastFile);
    if (!r) continue;
    const f = r.file;
    if (rel !== forecastPath(f.delivery_date, f.forecast_id)) errors.push(`${rel}: expected path ${forecastPath(f.delivery_date, f.forecast_id)}`);
    const h = valuesSha256(f.intervals);
    if (h !== f.values_sha256) errors.push(`${rel}: values_sha256 mismatch (file says ${f.values_sha256.slice(0, 12)}…, computed ${h.slice(0, 12)}…)`);
    art.forecasts.push({ file: f, raw: r.raw, rel });
  }
  errors.push(
    ...checkRevisionIntegrity(
      art.forecasts.map(({ file: f }) => ({ forecast_id: f.forecast_id, delivery_date: f.delivery_date, revision: f.revision, generated_at_utc: f.timestamps.generated_at_utc })),
    ),
  );

  for (const abs of walk(join(root, 'actuals'))) {
    const rel = relative(root, abs);
    const r = parse(abs, actualsFile);
    if (!r) continue;
    if (rel !== actualsPath(r.file.delivery_date)) errors.push(`${rel}: expected path ${actualsPath(r.file.delivery_date)}`);
    art.actuals.push({ file: r.file, raw: r.raw, rel });
  }

  // Ledger cross-references
  const byId = new Map(art.forecasts.map((f) => [f.file.forecast_id, f.file]));
  for (const e of art.ledger?.events ?? []) {
    const f = byId.get(e.forecast_id);
    if (!f) errors.push(`publications/ledger.json: event ${e.event_id} references unknown forecast ${e.forecast_id}`);
    else if (e.type === 'published' && e.values_sha256 !== f.values_sha256) {
      errors.push(`publications/ledger.json: event ${e.event_id} hash does not match ${e.forecast_id}`);
    }
  }

  // Model registry cross-references
  if (art.registry) {
    const known = new Set(art.registry.models.flatMap((m) => m.versions.map((v) => `${m.model_id}@${v.model_version}`)));
    for (const { file: f, rel } of art.forecasts) {
      const k = `${f.model.model_id}@${f.model.model_version}`;
      if (!known.has(k)) errors.push(`${rel}: model ${k} is not in models/registry.json`);
    }
  } else if (art.forecasts.length) {
    errors.push('models/registry.json is required when forecasts are present');
  }

  // Offline evaluation
  for (const exp of art.offlineIndex?.experiments ?? []) {
    const abs = join(root, exp.predictions_file);
    if (!existsSync(abs)) {
      errors.push(`evaluation/offline/index.json: missing predictions file ${exp.predictions_file}`);
      continue;
    }
    const r = parse(abs, offlinePredictionsFile);
    if (!r) continue;
    if (r.file.experiment_id !== exp.experiment_id) errors.push(`${exp.predictions_file}: experiment_id mismatch`);
    const keys = new Set(Object.keys(r.file.predictions));
    for (const m of exp.models) if (!keys.has(`${m.model_id}@${m.model_version}`)) errors.push(`${exp.predictions_file}: no predictions for ${m.model_id}@${m.model_version}`);
    if (!keys.has(`${exp.baseline.model_id}@${exp.baseline.model_version}`)) errors.push(`${exp.predictions_file}: baseline predictions missing`);
    const first = r.file.delivery_date[0];
    const last = r.file.delivery_date.at(-1);
    if (first && (first < exp.test_period.start || (last && last > exp.test_period.end))) {
      errors.push(`${exp.predictions_file}: predictions fall outside the declared test period`);
    }
    if (exp.train_period.end >= exp.test_period.start) errors.push(`${exp.experiment_id}: training period overlaps the test period (look-ahead risk)`);
    art.offlinePredictions.set(exp.experiment_id, r);
  }

  if (expectedMode === 'production' && art.forecasts.length === 0) warnings.push('No production forecasts found — dashboards will show empty states.');
  return { artifacts: art, errors, warnings };
}

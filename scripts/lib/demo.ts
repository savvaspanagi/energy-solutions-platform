/**
 * Deterministic DEMONSTRATION data generator (synthetic — never genuine market data).
 *
 * Produces the same source-artifact structure that the production pipeline will deliver
 * (see docs/data_contract.md), with every file tagged `data_mode: "demo"`. Values are produced
 * from a simple, seeded physical-ish toy model so that dashboards look plausible, but they
 * carry NO information about the real Cyprus market.
 */
import { DateTime } from 'luxon';
import { addDays, dateRange, deliveryIntervals, localTimeOnOffsetDay, todayLocal, toUtcIso } from '../../src/lib/time/intervals';
import { makeForecastId } from '../../src/lib/market/versioning';
import { valuesSha256 } from '../../src/lib/market/hash';
import type {
  ActualsFile,
  ForecastFile,
  LedgerEvent,
  MarketTimeseriesFile,
  ModelRegistryFile,
  OfflineIndexFile,
  OfflinePredictionsFile,
  RunsFile,
  StatusFile,
} from '../../src/lib/market/schemas';

const TZ = 'Europe/Nicosia';
const SV = '1.0.0';
const MODE = 'demo' as const;

/* -------------------------------- seeded randomness -------------------------------- */
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: string) {
  let a = hashString(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r: () => number): number {
  const u = Math.max(r(), 1e-12);
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
const round2 = (x: number) => Math.round(x * 100) / 100;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/* -------------------------------- toy market model -------------------------------- */
interface DaySeries {
  date: string;
  starts: string[];
  ends: string[];
  demand: number[];
  res: number[];
  price: number[];
  volume: number[];
}

function simulateDay(date: string): DaySeries {
  const r = rng(`day:${date}`);
  const ivs = deliveryIntervals(date, TZ, 30);
  const dt = DateTime.fromISO(date, { zone: TZ });
  const doy = dt.ordinal;
  const weekend = dt.weekday >= 6;
  const summer = Math.cos(((doy - 200) / 365) * 2 * Math.PI); // +1 mid-July, −1 mid-January
  const clearness = clamp(0.55 + 0.4 * r() + 0.1 * summer, 0.15, 1);
  const windBase = 40 + 80 * r();
  const solarCap = 430 + 120 * summer;
  const dayLen = 12 + 2.2 * summer;
  const out: DaySeries = { date, starts: [], ends: [], demand: [], res: [], price: [], volume: [] };
  for (const iv of ivs) {
    const local = DateTime.fromISO(iv.delivery_start_utc, { zone: 'utc' }).setZone(TZ);
    const h = local.hour + local.minute / 60 + 0.25;
    const morning = Math.exp(-((h - 9.5) ** 2) / 8);
    const evening = Math.exp(-((h - 19.5) ** 2) / 5);
    const night = h < 6 ? -0.25 : 0;
    const cooling = 160 * Math.max(0, summer) * Math.exp(-((h - 15) ** 2) / 18);
    let demand = 520 + 150 * morning + 230 * evening + 200 * night + cooling + (weekend ? -60 : 0) + 15 * gauss(r);
    const sunrise = 12.5 - dayLen / 2;
    const solarShape = Math.max(0, Math.sin((Math.PI * (h - sunrise)) / dayLen));
    const solar = solarCap * clearness * solarShape ** 1.2;
    const wind = clamp(windBase + 25 * gauss(r), 0, 160);
    demand = Math.max(300, demand);
    const res = solar + wind;
    const net = demand - res;
    let price: number;
    if (net < 180 + 40 * r()) price = Math.max(0, 4 * r() - 1.5);
    else price = 55 + 0.42 * (net - 180) + 70 * evening + 18 * gauss(r);
    if (evening > 0.6 && r() < 0.06) price += 120 * r();
    price = clamp(price, 0, 400);
    out.starts.push(iv.delivery_start_utc);
    out.ends.push(iv.delivery_end_utc);
    out.demand.push(round2(demand));
    out.res.push(round2(res));
    out.price.push(round2(price < 0.05 ? 0 : price));
    out.volume.push(round2((demand * 0.62 + 20 * gauss(r)) / 2));
  }
  return out;
}

/** Synthetic model prediction for an interval: actual + model-specific noise/bias. */
function predict(model: string, date: string, actual: number[], weekAgo: number[] | null, seedSuffix = ''): number[] {
  const r = rng(`pred:${model}:${date}${seedSuffix}`);
  const spec: Record<string, { sd: number; bias: number; shrink: number }> = {
    'lgbm@1.0.0': { sd: 17, bias: 3, shrink: 0.9 },
    'lgbm@1.1.0': { sd: 14, bias: 1, shrink: 0.92 },
    'lear@1.0.0': { sd: 21, bias: -2, shrink: 0.85 },
    'regime@0.9.0': { sd: 18, bias: 0, shrink: 0.88 },
  };
  if (model.startsWith('naive-week')) return actual.map((a, i) => (weekAgo ? weekAgo[Math.min(i, weekAgo.length - 1)] : a));
  const s = spec[model];
  const mean = actual.reduce((x, y) => x + y, 0) / actual.length;
  const dayShock = 12 * gauss(r);
  return actual.map((a) => round2(clamp(mean + s.shrink * (a - mean) + s.bias + dayShock + s.sd * gauss(r), 0, 400)));
}

/* -------------------------------- assembly -------------------------------- */
export interface DemoOptions {
  /** "Now" for the generator (defaults to current time). Data after this instant is not produced. */
  now?: Date;
  historyDays?: number;
}

export interface DemoArtifacts {
  registry: ModelRegistryFile;
  forecasts: ForecastFile[];
  actuals: ActualsFile[];
  ledger: { schema_version: string; data_mode: 'demo'; record_type: 'publication_ledger'; events: LedgerEvent[] };
  runs: RunsFile;
  status: StatusFile;
  offlineIndex: OfflineIndexFile;
  offlinePredictions: OfflinePredictionsFile[];
  timeseries: MarketTimeseriesFile;
  generatedFor: string;
}

export function generateDemo(opts: DemoOptions = {}): DemoArtifacts {
  const now = opts.now ?? new Date();
  const nowIso = toUtcIso(DateTime.fromJSDate(now));
  const today = todayLocal(TZ, now);
  const horizon = addDays(today, 1);
  const historyDays = opts.historyDays ?? 150;
  const first = addDays(horizon, -historyDays);
  const allDates = dateRange(first, horizon);
  const sims = new Map(allDates.map((d) => [d, simulateDay(d)]));
  const atLocal = (date: string, time: string, offset: number) => localTimeOnOffsetDay(date, time, offset, TZ);
  const plusMin = (iso: string, m: number) => toUtcIso(DateTime.fromISO(iso, { zone: 'utc' }).plus({ minutes: m }));
  const lte = (a: string, b: string) => Date.parse(a) <= Date.parse(b);

  /* ---- actuals (results become observable D-1 ~14:10 local) ---- */
  const actuals: ActualsFile[] = [];
  for (const d of allDates) {
    const firstObs = atLocal(d, '14:10', -1);
    if (!lte(firstObs, nowIso)) continue;
    const s = sims.get(d)!;
    actuals.push({
      schema_version: SV,
      data_mode: MODE,
      record_type: 'actuals',
      market: 'CY-DAM',
      delivery_date: d,
      timezone: TZ,
      interval_minutes: 30,
      unit: 'EUR/MWh',
      source: {
        organisation: 'DEMO — synthetic (not TSOC data)',
        report: 'Demonstration dataset',
        url: 'https://tsoc.org.cy/competitive-electricity-market/mms-reports/day-ahead-market-daily-activity-reports-en/',
        document_url: null,
        document_sha256: null,
      },
      publication: {
        official_published_at_utc: null,
        official_timestamp_evidence: null,
        first_observed_at_utc: firstObs,
        retrieved_at_utc: plusMin(firstObs, 1),
      },
      status: 'final',
      revision: 1,
      intervals: s.starts.map((st, i) => ({ period: i + 1, delivery_start_utc: st, delivery_end_utc: s.ends[i], price: s.price[i] })),
    });
  }

  /* ---- operational (live) forecasts: last 45 days ---- */
  const liveStart = addDays(horizon, -45);
  const versionSwitch = addDays(horizon, -20);
  const failedDays = new Set([addDays(horizon, -33), addDays(horizon, -12)]);
  const unverifiedDay = addDays(horizon, -27);
  const lateDay = addDays(horizon, -16);
  const forecasts: ForecastFile[] = [];
  const events: LedgerEvent[] = [];
  const runs: RunsFile['runs'] = [];
  const pendingEvents: { at: string; ev: Omit<LedgerEvent, 'event_id' | 'sequence'> }[] = [];

  for (const d of dateRange(liveStart, horizon)) {
    const s = sims.get(d)!;
    const products: { id: string; label: string; time: string; model: string; role: 'operational' | 'experimental' }[] = [];
    const lgbm = d >= versionSwitch ? 'lgbm@1.1.0' : 'lgbm@1.0.0';
    products.push({ id: 'd1-0800', label: 'D-1 08:00', time: '08:00', model: lgbm, role: 'operational' });
    if (rng(`rev:${d}`)() < 0.3) products.push({ id: 'd1-1030', label: 'D-1 10:30', time: '10:30', model: lgbm, role: 'operational' });
    if (rng(`chal:${d}`)() < 0.4) products.push({ id: 'd1-0800', label: 'D-1 08:00', time: '08:05', model: 'lear@1.0.0', role: 'experimental' });

    products.sort((x, y) => x.time.localeCompare(y.time)); // revisions follow generation order
    if (failedDays.has(d)) {
      runs.push({ run_id: `demo-run-${d}-0800`, delivery_date: d, product_id: 'd1-0800', attempted_at_utc: atLocal(d, '08:00', -1), status: 'failed', forecast_id: null, message: 'DEMO: simulated input-data download failure' });
      continue;
    }
    let revision = 0;
    for (const p of products) {
      const generated = plusMin(atLocal(d, p.time, -1), 7);
      if (!lte(generated, nowIso)) continue;
      revision += 1;
      const [modelId, modelVersion] = p.model.split('@');
      const pred = predict(p.model, d, s.price, null, `:${p.id}`);
      const rq = rng(`q:${d}:${p.id}:${p.model}`);
      const intervals = s.starts.map((st, i) => {
        const w = 18 + 10 * rq();
        return {
          period: i + 1,
          delivery_start_utc: st,
          delivery_end_utc: s.ends[i],
          price: pred[i],
          p10: round2(Math.max(0, pred[i] - w)),
          p50: pred[i],
          p90: round2(pred[i] + w * 1.2),
        };
      });
      const id = makeForecastId(d, revision);
      const f: ForecastFile = {
        schema_version: SV,
        data_mode: MODE,
        record_type: 'forecast',
        forecast_id: id,
        revision,
        market: 'CY-DAM',
        delivery_date: d,
        timezone: TZ,
        interval_minutes: 30,
        unit: 'EUR/MWh',
        product: { id: p.id, label: p.label, target_issue_local: p.time.slice(0, 5), day_offset: -1 },
        role: p.role,
        model: { model_id: modelId, model_version: modelVersion },
        timestamps: { data_cutoff_utc: atLocal(d, p.time, -1), generated_at_utc: generated },
        provenance: {
          source_repository: 'demo (synthetic)',
          source_commit: null,
          artifact_sha256: null,
          pipeline_run_url: null,
          feature_vintage: `demo-${addDays(d, -1)}`,
        },
        values_sha256: '',
        intervals,
      };
      f.values_sha256 = valuesSha256(f.intervals);
      forecasts.push(f);
      runs.push({ run_id: `demo-run-${d}-${p.id}-${modelId}`, delivery_date: d, product_id: p.id, attempted_at_utc: atLocal(d, p.time, -1), status: 'success', forecast_id: id });

      const pubAt = plusMin(generated, 4);
      pendingEvents.push({
        at: pubAt,
        ev: { forecast_id: id, recorded_at_utc: pubAt, type: 'published', public_url: `forecasts/${id}`, values_sha256: f.values_sha256, evidence: [{ kind: 'self_reported', observed_at_utc: pubAt, details: 'DEMO publisher record' }] },
      });
      if (d === unverifiedDay) continue; // demo: verification evidence missing
      const verifyAt = d === lateDay && p.role === 'operational' ? atLocal(d, '13:40', -1) : plusMin(generated, 12);
      if (!lte(verifyAt, nowIso)) continue;
      pendingEvents.push({
        at: verifyAt,
        ev: {
          forecast_id: id,
          recorded_at_utc: verifyAt,
          type: 'verified',
          verified_public_at_utc: verifyAt,
          evidence: [
            { kind: 'github_pages_deployment', url: null, observed_at_utc: verifyAt, details: 'DEMO — simulated deployment record' },
            { kind: 'http_fetch_check', url: null, observed_at_utc: verifyAt, details: 'DEMO — simulated HTTP 200 + matching SHA-256' },
          ],
        },
      });
    }
  }
  pendingEvents.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  pendingEvents.forEach((p, i) => events.push({ ...p.ev, event_id: `evt-${String(i + 1).padStart(6, '0')}`, sequence: i + 1 } as LedgerEvent));

  /* ---- offline evaluation (walk-forward demo experiments) ---- */
  const evalDates = actuals.map((a) => a.delivery_date).filter((d) => d < liveStart);
  const mkPredictions = (expId: string, dates: string[], models: string[], suffix: string): OfflinePredictionsFile => {
    const p: OfflinePredictionsFile = {
      schema_version: SV,
      data_mode: MODE,
      record_type: 'offline_predictions',
      experiment_id: expId,
      delivery_start_utc: [],
      delivery_date: [],
      period: [],
      actual: [],
      predictions: Object.fromEntries(models.map((m) => [m, [] as (number | null)[]])),
    };
    for (const d of dates) {
      const s = sims.get(d)!;
      const wk = sims.get(addDays(d, -7))?.price ?? null;
      s.starts.forEach((st, i) => {
        p.delivery_start_utc.push(st);
        p.delivery_date.push(d);
        p.period.push(i + 1);
        p.actual.push(s.price[i]);
      });
      for (const m of models) p.predictions[m].push(...predict(m, d, s.price, wk, suffix));
    }
    return p;
  };
  const testDates = evalDates.filter((d) => d >= addDays(first, 7));
  const models = ['naive-week@1.0.0', 'lear@1.0.0', 'lgbm@1.0.0', 'lgbm@1.1.0', 'regime@0.9.0'];
  const exp1 = mkPredictions('demo-wf-d1-0800', testDates, models, ':0800');
  const exp2Dates = testDates.slice(Math.floor(testDates.length / 2));
  const exp2 = mkPredictions('demo-wf-d1-1230', exp2Dates, ['naive-week@1.0.0', 'lear@1.0.0', 'lgbm@1.1.0'], ':1230');
  const expMeta = (id: string, title: string, cutoff: string, dates: string[], ms: string[], file: string) => ({
    experiment_id: id,
    title,
    description: `DEMONSTRATION experiment with synthetic predictions. Illustrates the walk-forward evaluation layout only; results are not genuine model performance.`,
    method: 'walk_forward' as const,
    information_cutoff: { issue_time_local: cutoff, day_offset: -1, description: `Only information demonstrably public before D-1 ${cutoff} Europe/Nicosia.` },
    retraining: 'Daily expanding-window retraining (demo description)',
    train_period: { start: addDays(first, -180), end: addDays(dates[0], -1) },
    test_period: { start: dates[0], end: dates.at(-1)! },
    data_availability_assumptions: [
      'DEMO: synthetic data — no availability assumptions apply.',
      'In production, every feature must have a documented publication time ≤ the information cutoff.',
    ],
    baseline: { model_id: 'naive-week', model_version: '1.0.0' },
    models: ms.map((m) => {
      const [model_id, model_version] = m.split('@');
      return { model_id, model_version, label: `${model_id} ${model_version}`, description: `Demo model ${model_id}` };
    }),
    predictions_file: file,
    source_commit: null,
    generated_at_utc: nowIso,
  });
  const offlineIndex: OfflineIndexFile = {
    schema_version: SV,
    data_mode: MODE,
    record_type: 'offline_evaluation_index',
    experiments: [
      expMeta('demo-wf-d1-0800', 'Demo walk-forward backtest — D-1 08:00 cutoff', '08:00', testDates, models, 'evaluation/offline/demo-wf-d1-0800.json'),
      expMeta('demo-wf-d1-1230', 'Demo walk-forward backtest — D-1 12:30 cutoff', '12:30', exp2Dates, ['naive-week@1.0.0', 'lear@1.0.0', 'lgbm@1.1.0'], 'evaluation/offline/demo-wf-d1-1230.json'),
    ],
  };

  /* ---- model registry ---- */
  const registry: ModelRegistryFile = {
    schema_version: SV,
    data_mode: MODE,
    record_type: 'model_registry',
    models: [
      { model_id: 'naive-week', name: 'Weekly seasonal naïve (demo)', family: 'Baseline', description: 'Same interval one week earlier. Illustrative baseline for the demonstration dataset.', is_baseline: true, versions: [{ model_version: '1.0.0', status: 'baseline' }] },
      { model_id: 'lear', name: 'Regularised linear model (demo)', family: 'Linear / LEAR-style', description: 'Illustrative placeholder for a LEAR-style regularised autoregressive model. Demo predictions are synthetic.', is_baseline: false, versions: [{ model_version: '1.0.0', status: 'experimental' }] },
      {
        model_id: 'lgbm',
        name: 'Gradient-boosted trees (demo)',
        family: 'Tree ensemble',
        description: 'Illustrative placeholder for a gradient-boosting model. Demo predictions are synthetic.',
        is_baseline: false,
        versions: [
          { model_version: '1.0.0', status: 'retired', notes: 'Demo: replaced by 1.1.0' },
          { model_version: '1.1.0', status: 'operational', released_at_utc: atLocal(versionSwitch, '00:00', -2) },
        ],
      },
      { model_id: 'regime', name: 'Two-stage regime model (demo)', family: 'Classifier + regressor', description: 'Illustrative placeholder for a zero/low-price regime classifier combined with a conditional regressor.', is_baseline: false, versions: [{ model_version: '0.9.0', status: 'experimental' }] },
    ],
  };

  /* ---- market overview time series ---- */
  const tsDates = actuals.map((a) => a.delivery_date);
  const timeseries: MarketTimeseriesFile = {
    schema_version: SV,
    data_mode: MODE,
    record_type: 'market_timeseries',
    indicators: [
      { id: 'dam_price', label: 'Day-ahead market clearing price', unit: 'EUR/MWh', category: 'price', status: 'demo', source: 'DEMO (synthetic). Production source: TSOC DAM daily activity reports', source_url: 'https://tsoc.org.cy/competitive-electricity-market/mms-reports/day-ahead-market-daily-activity-reports-en/', description: 'Market clearing price per 30-minute interval.' },
      { id: 'demand_forecast', label: 'Demand forecast', unit: 'MW', category: 'demand', status: 'demo', source: 'DEMO (synthetic). Production source: TSOC load forecast reports', source_url: 'https://tsoc.org.cy/competitive-electricity-market/mms-reports/true-load-net-load-res-injection-forecast-reports-en/', description: 'Forecast system demand (definition to be verified against TSOC report metadata).' },
      { id: 'res_forecast', label: 'Renewable generation forecast', unit: 'MW', category: 'renewables', status: 'demo', source: 'DEMO (synthetic). Production source: TSOC RES injection forecast reports', source_url: 'https://tsoc.org.cy/competitive-electricity-market/mms-reports/true-load-net-load-res-injection-forecast-reports-en/', description: 'Forecast renewable injection.' },
      { id: 'dam_traded_volume', label: 'Day-ahead traded quantity', unit: 'MWh', category: 'volume', status: 'demo', source: 'DEMO (synthetic). Production source: TSOC DAM daily activity reports', source_url: 'https://tsoc.org.cy/competitive-electricity-market/mms-reports/day-ahead-market-daily-activity-reports-en/', description: 'Cleared DAM energy per interval.' },
      { id: 'forward_results', label: 'Forward market results', unit: 'MWh', category: 'forward', status: 'planned', source: 'Planned — TSOC forward market reports (to be verified)', source_url: 'https://tsoc.org.cy/competitive-electricity-market/mms-reports/', description: 'Forward market nominations/results. Integration planned after report formats are verified.' },
    ],
    delivery_start_utc: [],
    values: { dam_price: [], demand_forecast: [], res_forecast: [], dam_traded_volume: [] },
  };
  for (const d of tsDates) {
    const s = sims.get(d)!;
    timeseries.delivery_start_utc.push(...s.starts);
    timeseries.values.dam_price.push(...s.price);
    timeseries.values.demand_forecast.push(...s.demand);
    timeseries.values.res_forecast.push(...s.res);
    timeseries.values.dam_traded_volume.push(...s.volume);
  }

  const lastSuccess = [...runs].filter((r) => r.status === 'success').sort((a, b) => a.attempted_at_utc.localeCompare(b.attempted_at_utc)).at(-1);
  const status: StatusFile = {
    schema_version: SV,
    data_mode: MODE,
    record_type: 'operational_status',
    generated_at_utc: nowIso,
    pipeline: {
      state: 'demonstration',
      last_successful_update_utc: lastSuccess ? plusMin(lastSuccess.attempted_at_utc, 7) : null,
      last_attempt_utc: runs.at(-1)?.attempted_at_utc ?? null,
      message: 'Demonstration mode — production forecasting automation is not active.',
    },
    live_tracking_start_date: liveStart,
    selection_policy: 'first_eligible_operational',
  };

  return {
    registry,
    forecasts,
    actuals,
    ledger: { schema_version: SV, data_mode: MODE, record_type: 'publication_ledger', events },
    runs: { schema_version: SV, data_mode: MODE, record_type: 'operational_runs', runs: runs.sort((a, b) => a.attempted_at_utc.localeCompare(b.attempted_at_utc)) },
    status,
    offlineIndex,
    offlinePredictions: [exp1, exp2],
    timeseries,
    generatedFor: nowIso,
  };
}

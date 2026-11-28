/**
 * Data contract v1 for the Cyprus DAM analytics platform (see docs/data_contract.md).
 *
 * These schemas validate every artifact BEFORE publication. They are intentionally strict:
 * unknown record types, malformed timestamps, inconsistent interval grids and mixed demo /
 * production data are rejected.
 */
import { z } from 'zod';
import { deliveryIntervals } from '../time/intervals';

export const SCHEMA_VERSION = '1.0.0';

export const utcTimestamp = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/, 'must be an ISO-8601 UTC timestamp ending in Z')
  .refine((s) => !Number.isNaN(Date.parse(s)), 'invalid timestamp');
export const localDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), 'invalid date');
export const sha256Hex = z.string().regex(/^[a-f0-9]{64}$/, 'must be a lowercase hex SHA-256');
export const dataMode = z.enum(['demo', 'production']);
export const schemaVersion = z.string().regex(/^1\.\d+\.\d+$/, 'unsupported schema major version');
/** Permanent forecast identifier: cydam-<delivery date>-r<revision, zero padded>. */
export const forecastId = z.string().regex(/^cydam-\d{4}-\d{2}-\d{2}-r\d{2,3}$/, 'invalid forecast_id');
export const modelId = z.string().regex(/^[a-z0-9][a-z0-9_-]{1,48}$/, 'model_id must be lowercase slug');
export const modelVersion = z.string().regex(/^\d+\.\d+\.\d+([-+][0-9A-Za-z.-]+)?$/, 'model_version must be semver');

const finite = z.number().refine(Number.isFinite, 'must be finite');

const header = {
  schema_version: schemaVersion,
  data_mode: dataMode,
};

/* ------------------------------------------------------------------------------------------ */
/* Forecast (immutable once published)                                                        */
/* ------------------------------------------------------------------------------------------ */

export const forecastInterval = z.object({
  period: z.number().int().min(1),
  delivery_start_utc: utcTimestamp,
  delivery_end_utc: utcTimestamp,
  price: finite,
  p10: finite.nullable().optional(),
  p50: finite.nullable().optional(),
  p90: finite.nullable().optional(),
  flags: z.array(z.string()).optional(),
});

export const forecastFile = z
  .object({
    ...header,
    record_type: z.literal('forecast'),
    forecast_id: forecastId,
    revision: z.number().int().min(1),
    market: z.literal('CY-DAM'),
    delivery_date: localDate,
    timezone: z.literal('Europe/Nicosia'),
    interval_minutes: z.literal(30),
    unit: z.literal('EUR/MWh'),
    product: z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      target_issue_local: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
      day_offset: z.number().int().max(0).nullable().optional(),
    }),
    role: z.enum(['operational', 'experimental']),
    model: z.object({ model_id: modelId, model_version: modelVersion }),
    timestamps: z.object({
      /** Latest information timestamp used by the model (self-reported by the engine). */
      data_cutoff_utc: utcTimestamp,
      /** When the engine produced the forecast (self-reported; NOT proof of publication). */
      generated_at_utc: utcTimestamp,
    }),
    provenance: z.object({
      source_repository: z.string().nullable().optional(),
      source_commit: z.string().regex(/^[a-f0-9]{7,40}$/).nullable().optional(),
      artifact_sha256: sha256Hex.nullable().optional(),
      pipeline_run_url: z.url().nullable().optional(),
      feature_vintage: z.string().nullable().optional(),
    }),
    /** SHA-256 of the canonical serialisation of `intervals` (see canonicalIntervals()). */
    values_sha256: sha256Hex,
    intervals: z.array(forecastInterval).min(1),
  })
  .superRefine((f, ctx) => {
    const idPrefix = `cydam-${f.delivery_date}-r`;
    if (!f.forecast_id.startsWith(idPrefix)) {
      ctx.addIssue({ code: 'custom', message: `forecast_id must start with ${idPrefix}`, path: ['forecast_id'] });
    } else if (Number(f.forecast_id.slice(idPrefix.length)) !== f.revision) {
      ctx.addIssue({ code: 'custom', message: 'forecast_id revision suffix must equal `revision`', path: ['forecast_id'] });
    }
    if (Date.parse(f.timestamps.data_cutoff_utc) > Date.parse(f.timestamps.generated_at_utc)) {
      ctx.addIssue({ code: 'custom', message: 'data_cutoff_utc must not be after generated_at_utc', path: ['timestamps'] });
    }
    checkIntervalGrid(f.delivery_date, f.intervals, ctx);
    f.intervals.forEach((iv, i) => {
      const q = [iv.p10, iv.p50, iv.p90].filter((v): v is number => typeof v === 'number');
      for (let k = 1; k < q.length; k++) {
        if (q[k] < q[k - 1]) {
          ctx.addIssue({ code: 'custom', message: 'quantiles must be non-decreasing (p10 ≤ p50 ≤ p90)', path: ['intervals', i] });
          break;
        }
      }
    });
  });

function checkIntervalGrid(
  deliveryDate: string,
  intervals: { period: number; delivery_start_utc: string; delivery_end_utc: string }[],
  ctx: z.RefinementCtx,
) {
  const expected = deliveryIntervals(deliveryDate);
  if (intervals.length !== expected.length) {
    ctx.addIssue({
      code: 'custom',
      message: `expected ${expected.length} intervals for ${deliveryDate} (Europe/Nicosia, 30 min), got ${intervals.length}`,
      path: ['intervals'],
    });
    return;
  }
  for (let i = 0; i < expected.length; i++) {
    const e = expected[i];
    const g = intervals[i];
    if (g.period !== e.period || g.delivery_start_utc !== e.delivery_start_utc || g.delivery_end_utc !== e.delivery_end_utc) {
      ctx.addIssue({
        code: 'custom',
        message: `interval ${i} does not match the official grid (expected period ${e.period} starting ${e.delivery_start_utc})`,
        path: ['intervals', i],
      });
      return;
    }
  }
}

/* ------------------------------------------------------------------------------------------ */
/* Actual market results                                                                      */
/* ------------------------------------------------------------------------------------------ */

export const actualsFile = z
  .object({
    ...header,
    record_type: z.literal('actuals'),
    market: z.literal('CY-DAM'),
    delivery_date: localDate,
    timezone: z.literal('Europe/Nicosia'),
    interval_minutes: z.literal(30),
    unit: z.literal('EUR/MWh'),
    source: z.object({
      organisation: z.string().min(1),
      report: z.string().min(1),
      url: z.url(),
      document_url: z.url().nullable().optional(),
      document_sha256: sha256Hex.nullable().optional(),
    }),
    publication: z.object({
      /** Official publication time — ONLY if documented by the source itself. */
      official_published_at_utc: utcTimestamp.nullable(),
      official_timestamp_evidence: z.string().nullable(),
      /** When our collector first saw the results. An UPPER bound on publication, not the publication time. */
      first_observed_at_utc: utcTimestamp,
      retrieved_at_utc: utcTimestamp,
    }),
    status: z.enum(['final', 'provisional']),
    revision: z.number().int().min(1),
    intervals: z
      .array(
        z.object({
          period: z.number().int().min(1),
          delivery_start_utc: utcTimestamp,
          delivery_end_utc: utcTimestamp,
          /** null = missing in the official source (distinct from a zero price). */
          price: finite.nullable(),
        }),
      )
      .min(1),
  })
  .superRefine((a, ctx) => {
    checkIntervalGrid(a.delivery_date, a.intervals, ctx);
    if (a.publication.official_published_at_utc && !a.publication.official_timestamp_evidence) {
      ctx.addIssue({ code: 'custom', message: 'official_published_at_utc requires official_timestamp_evidence', path: ['publication'] });
    }
  });

/* ------------------------------------------------------------------------------------------ */
/* Publication ledger (append-only event log)                                                 */
/* ------------------------------------------------------------------------------------------ */

/** Evidence kinds that can establish public availability. */
export const STRONG_EVIDENCE_KINDS = ['github_pages_deployment', 'github_actions_run', 'http_fetch_check', 'web_archive_snapshot'] as const;
/** Evidence kinds that are recorded but are NEVER sufficient on their own. */
export const WEAK_EVIDENCE_KINDS = ['git_commit', 'self_reported', 'file_timestamp'] as const;

export const evidence = z.object({
  kind: z.enum([...STRONG_EVIDENCE_KINDS, ...WEAK_EVIDENCE_KINDS]),
  url: z.url().nullable().optional(),
  observed_at_utc: utcTimestamp,
  details: z.string().optional(),
});

export const ledgerEvent = z
  .object({
    event_id: z.string().regex(/^evt-\d{6,}$/),
    sequence: z.number().int().min(1),
    forecast_id: forecastId,
    recorded_at_utc: utcTimestamp,
    type: z.enum(['published', 'verified', 'verification_failed', 'notice']),
    public_url: z.string().nullable().optional(),
    values_sha256: sha256Hex.nullable().optional(),
    verified_public_at_utc: utcTimestamp.nullable().optional(),
    evidence: z.array(evidence).optional(),
    note: z.string().optional(),
  })
  .superRefine((e, ctx) => {
    if (e.type === 'verified') {
      if (!e.verified_public_at_utc) ctx.addIssue({ code: 'custom', message: 'verified events require verified_public_at_utc', path: ['verified_public_at_utc'] });
      const strong = (e.evidence ?? []).filter((x) => (STRONG_EVIDENCE_KINDS as readonly string[]).includes(x.kind));
      if (strong.length === 0) ctx.addIssue({ code: 'custom', message: 'verified events require at least one strong evidence item', path: ['evidence'] });
    }
    if (e.type === 'published' && !e.values_sha256) {
      ctx.addIssue({ code: 'custom', message: 'published events must record values_sha256', path: ['values_sha256'] });
    }
  });

export const ledgerFile = z
  .object({
    ...header,
    record_type: z.literal('publication_ledger'),
    events: z.array(ledgerEvent),
  })
  .superRefine((l, ctx) => {
    l.events.forEach((e, i) => {
      if (e.sequence !== i + 1) ctx.addIssue({ code: 'custom', message: `event sequence must be contiguous (expected ${i + 1})`, path: ['events', i, 'sequence'] });
      if (i > 0 && Date.parse(e.recorded_at_utc) < Date.parse(l.events[i - 1].recorded_at_utc)) {
        ctx.addIssue({ code: 'custom', message: 'events must be recorded in chronological order', path: ['events', i, 'recorded_at_utc'] });
      }
    });
    const ids = new Set<string>();
    l.events.forEach((e, i) => {
      if (ids.has(e.event_id)) ctx.addIssue({ code: 'custom', message: `duplicate event_id ${e.event_id}`, path: ['events', i, 'event_id'] });
      ids.add(e.event_id);
    });
  });

/* ------------------------------------------------------------------------------------------ */
/* Operations: run log + status                                                               */
/* ------------------------------------------------------------------------------------------ */

export const runsFile = z.object({
  ...header,
  record_type: z.literal('operational_runs'),
  runs: z.array(
    z.object({
      run_id: z.string().min(1),
      delivery_date: localDate,
      product_id: z.string().min(1),
      attempted_at_utc: utcTimestamp,
      status: z.enum(['success', 'failed', 'skipped']),
      forecast_id: forecastId.nullable().optional(),
      message: z.string().optional(),
      run_url: z.url().nullable().optional(),
    }),
  ),
});

export const statusFile = z.object({
  ...header,
  record_type: z.literal('operational_status'),
  generated_at_utc: utcTimestamp,
  pipeline: z.object({
    state: z.enum(['not_active', 'demonstration', 'operational', 'degraded', 'failed']),
    last_successful_update_utc: utcTimestamp.nullable(),
    last_attempt_utc: utcTimestamp.nullable(),
    message: z.string(),
  }),
  /** First delivery date covered by verified live tracking (null = live tracking not started). */
  live_tracking_start_date: localDate.nullable(),
  selection_policy: z.literal('first_eligible_operational'),
});

/* ------------------------------------------------------------------------------------------ */
/* Model registry                                                                             */
/* ------------------------------------------------------------------------------------------ */

export const modelRegistryFile = z.object({
  ...header,
  record_type: z.literal('model_registry'),
  models: z.array(
    z.object({
      model_id: modelId,
      name: z.string().min(1),
      family: z.string().min(1),
      description: z.string().min(1),
      is_baseline: z.boolean().default(false),
      versions: z
        .array(
          z.object({
            model_version: modelVersion,
            status: z.enum(['operational', 'experimental', 'retired', 'baseline']),
            released_at_utc: utcTimestamp.nullable().optional(),
            training_window: z.object({ start: localDate, end: localDate }).nullable().optional(),
            features_summary: z.string().optional(),
            source_commit: z.string().nullable().optional(),
            notes: z.string().optional(),
          }),
        )
        .min(1),
    }),
  ),
});

/* ------------------------------------------------------------------------------------------ */
/* Offline (backtesting) evaluation export                                                    */
/* ------------------------------------------------------------------------------------------ */

export const offlineExperiment = z.object({
  experiment_id: z.string().regex(/^[a-z0-9][a-z0-9_-]+$/),
  title: z.string().min(1),
  description: z.string().min(1),
  method: z.enum(['walk_forward', 'rolling_origin', 'expanding_window', 'holdout']),
  information_cutoff: z.object({
    issue_time_local: z.string().regex(/^\d{2}:\d{2}$/),
    day_offset: z.number().int().max(0),
    description: z.string(),
  }),
  retraining: z.string(),
  train_period: z.object({ start: localDate, end: localDate }),
  test_period: z.object({ start: localDate, end: localDate }),
  data_availability_assumptions: z.array(z.string()),
  baseline: z.object({ model_id: modelId, model_version: modelVersion }),
  models: z
    .array(z.object({ model_id: modelId, model_version: modelVersion, label: z.string(), description: z.string() }))
    .min(1),
  predictions_file: z.string().regex(/^evaluation\/offline\/[a-z0-9_.-]+\.json$/),
  source_commit: z.string().nullable().optional(),
  generated_at_utc: utcTimestamp,
});

export const offlineIndexFile = z.object({
  ...header,
  record_type: z.literal('offline_evaluation_index'),
  experiments: z.array(offlineExperiment),
});

export const offlinePredictionsFile = z
  .object({
    ...header,
    record_type: z.literal('offline_predictions'),
    experiment_id: z.string(),
    delivery_start_utc: z.array(utcTimestamp),
    delivery_date: z.array(localDate),
    period: z.array(z.number().int().min(1)),
    actual: z.array(finite.nullable()),
    /** Keyed by "<model_id>@<model_version>". */
    predictions: z.record(z.string().regex(/^[a-z0-9_-]+@\d+\.\d+\.\d+.*$/), z.array(finite.nullable())),
  })
  .superRefine((p, ctx) => {
    const n = p.delivery_start_utc.length;
    for (const [k, arr] of [['delivery_date', p.delivery_date], ['period', p.period], ['actual', p.actual]] as const) {
      if (arr.length !== n) ctx.addIssue({ code: 'custom', message: `${k} length ${arr.length} ≠ ${n}`, path: [k] });
    }
    for (const [k, arr] of Object.entries(p.predictions)) {
      if (arr.length !== n) ctx.addIssue({ code: 'custom', message: `predictions[${k}] length ${arr.length} ≠ ${n}`, path: ['predictions', k] });
    }
    for (let i = 1; i < n; i++) {
      if (p.delivery_start_utc[i] <= p.delivery_start_utc[i - 1]) {
        ctx.addIssue({ code: 'custom', message: 'delivery_start_utc must be strictly increasing (chronological)', path: ['delivery_start_utc', i] });
        break;
      }
    }
  });

/* ------------------------------------------------------------------------------------------ */
/* Market overview time series                                                                */
/* ------------------------------------------------------------------------------------------ */

export const marketIndicator = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  label: z.string(),
  unit: z.string(),
  category: z.enum(['price', 'demand', 'renewables', 'volume', 'forward', 'other']),
  status: z.enum(['available', 'demo', 'planned']),
  source: z.string(),
  source_url: z.url().nullable().optional(),
  description: z.string(),
});

export const marketTimeseriesFile = z
  .object({
    ...header,
    record_type: z.literal('market_timeseries'),
    indicators: z.array(marketIndicator),
    delivery_start_utc: z.array(utcTimestamp),
    values: z.record(z.string(), z.array(finite.nullable())),
  })
  .superRefine((m, ctx) => {
    for (const [k, arr] of Object.entries(m.values)) {
      if (!m.indicators.some((i) => i.id === k)) ctx.addIssue({ code: 'custom', message: `values.${k} has no indicator definition`, path: ['values', k] });
      if (arr.length !== m.delivery_start_utc.length) ctx.addIssue({ code: 'custom', message: `values.${k} length mismatch`, path: ['values', k] });
    }
  });

export type ForecastFile = z.infer<typeof forecastFile>;
export type ActualsFile = z.infer<typeof actualsFile>;
export type LedgerEvent = z.infer<typeof ledgerEvent>;
export type LedgerFile = z.infer<typeof ledgerFile>;
export type RunsFile = z.infer<typeof runsFile>;
export type StatusFile = z.infer<typeof statusFile>;
export type ModelRegistryFile = z.infer<typeof modelRegistryFile>;
export type OfflineIndexFile = z.infer<typeof offlineIndexFile>;
export type OfflineExperiment = z.infer<typeof offlineExperiment>;
export type OfflinePredictionsFile = z.infer<typeof offlinePredictionsFile>;
export type MarketTimeseriesFile = z.infer<typeof marketTimeseriesFile>;
export type Evidence = z.infer<typeof evidence>;

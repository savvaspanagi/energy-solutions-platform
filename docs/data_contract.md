# Data contract v1 (CY-DAM)

The website consumes **standardised artifacts** produced by the forecasting engine (`cyprus-da-market-forecast`) and by the publication/verification workflow. The website never trains models.

- **Authoritative definition:** `src/lib/market/schemas.ts` (Zod).
- **Language-neutral copy:** `docs/schemas/v1/*.schema.json` (JSON Schema 2020-12, regenerated with `npm run schemas:export`).
- **Cross-field rules** (interval grid, hashes, revision order, registry references, train/test overlap) are enforced by `npm run data:validate` (`scripts/lib/validate.ts`).

## General conventions

| Rule | Detail |
|---|---|
| Versioning | `schema_version: "1.MINOR.PATCH"`. Additive changes bump MINOR; breaking changes need a new major (`v2`) and a new public path. |
| Data mode | `data_mode: "demo" \| "production"`. A build accepts only one mode. |
| Time | All instants are UTC ISO-8601 with `Z` (`2026-11-28T06:07:00Z`). Delivery dates are local `YYYY-MM-DD` in Europe/Nicosia. |
| Intervals | 30-minute market time units identified by `delivery_start_utc`/`delivery_end_utc` and sequential `period` (1…N), where N = 46/48/50 on DST/normal days. Must match the grid from `deliveryIntervals()` exactly. |
| Units | Prices in `EUR/MWh`; power in `MW`; energy in `MWh`. |
| Missing vs zero | `null` = missing; `0` = a genuine zero price. |
| Encoding | UTF-8 JSON. Raw files are copied verbatim into the public site. |

## Source layout (`data/cyprus-dam/`)

| Path | Record type | Mutability |
|---|---|---|
| `models/registry.json` | `model_registry` | Editable (add versions; never delete referenced ones) |
| `forecasts/YYYY/MM/<forecast_id>.json` | `forecast` | **Immutable** |
| `actuals/YYYY/MM/<date>.json` | `actuals` | **Immutable** (corrections through a documented revision procedure) |
| `publications/ledger.json` | `publication_ledger` | **Append-only** |
| `operations/runs.json` | `operational_runs` | **Append-only** |
| `operations/status.json` | `operational_status` | Replaced on each run |
| `evaluation/offline/index.json` + `<experiment>.json` | `offline_evaluation_index`, `offline_predictions` | New experiments are added; existing ones are not rewritten |
| `market/timeseries.json` | `market_timeseries` | Replaced (may later be partitioned by month) |

## Forecast (`record_type: "forecast"`)

```json
{
  "schema_version": "1.0.0",
  "data_mode": "production",
  "record_type": "forecast",
  "forecast_id": "cydam-2026-11-29-r01",
  "revision": 1,
  "market": "CY-DAM",
  "delivery_date": "2026-11-29",
  "timezone": "Europe/Nicosia",
  "interval_minutes": 30,
  "unit": "EUR/MWh",
  "product": { "id": "d1-0800", "label": "D-1 08:00", "target_issue_local": "08:00", "day_offset": -1 },
  "role": "operational",
  "model": { "model_id": "lgbm", "model_version": "1.1.0" },
  "timestamps": { "data_cutoff_utc": "2026-11-28T06:00:00Z", "generated_at_utc": "2026-11-28T06:07:00Z" },
  "provenance": { "source_repository": "…", "source_commit": "abc1234", "artifact_sha256": null, "pipeline_run_url": null, "feature_vintage": "…" },
  "values_sha256": "<sha256 of canonical intervals>",
  "intervals": [
    { "period": 1, "delivery_start_utc": "2026-11-28T22:00:00Z", "delivery_end_utc": "2026-11-28T22:30:00Z", "price": 127.23, "p10": 108.16, "p50": 127.23, "p90": 150.12, "flags": [] }
  ]
}
```

- `forecast_id` is `cydam-<delivery_date>-r<NN>` and is permanent. Revisions are numbered 1, 2, 3… per delivery date in generation/publication order, across all models.
- `role`: `operational` forecasts are candidates for live evaluation; `experimental` (challenger) forecasts are archived but excluded.
- `timestamps` are **self-reported** by the engine. They are never proof of publication. The verified publication time lives in the ledger, because it is only known after publication and the forecast file must not change.
- `values_sha256` = SHA-256 of `JSON.stringify(intervals.map(i => [period, start, end, price, p10 ?? null, p50 ?? null, p90 ?? null]))`. See `src/lib/market/hash.ts`. Python equivalent:
  ```python
  rows = [[i["period"], i["delivery_start_utc"], i["delivery_end_utc"], i["price"], i.get("p10"), i.get("p50"), i.get("p90")] for i in intervals]
  hashlib.sha256(json.dumps(rows, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()
  ```
  JavaScript serialises numbers in shortest round-trip form (`127.0` → `127`). The engine should emit numbers rounded to 2 decimals and verify the hash with `npm run data:validate`.
- Mapping from the forecasting research plan's output fields: `delivery_start_utc` → `intervals[].delivery_start_utc`; `issue_time` → `timestamps.generated_at_utc` (with `product.target_issue_local`); `predicted_mcp` → `price`; `p10/p50/p90` → same; `model_version` → `model.model_version`; `feature_vintage` → `provenance.feature_vintage`; quality flags → `intervals[].flags`.

## Actual market results (`record_type: "actuals"`)

The file carries `source` (organisation, report, URL, optional document URL and SHA-256), `status` (`final`/`provisional`), `revision`, `intervals[].price` (nullable), and `publication`:

| Field | Meaning |
|---|---|
| `official_published_at_utc` | Publication time **documented by the official source**, or `null`. Requires `official_timestamp_evidence`. |
| `official_timestamp_evidence` | Where that timestamp comes from (e.g. a report header field or an HTTP `Last-Modified` header, if judged reliable). |
| `first_observed_at_utc` | When our collector first saw the results. This is an **upper bound** on publication, never the publication time. |
| `retrieved_at_utc` | When this file's data were retrieved. |

## Publication ledger (`record_type: "publication_ledger"`)

This is an append-only list of events with contiguous `sequence` numbers and chronological `recorded_at_utc`:

| `type` | Required fields |
|---|---|
| `published` | `forecast_id`, `values_sha256`, `public_url` |
| `verified` | `verified_public_at_utc` and ≥ 1 **strong** `evidence` item |
| `verification_failed` | `note` |
| `notice` | `note` (e.g. a known issue) |

Evidence `kind`:
- Strong: `github_pages_deployment`, `github_actions_run`, `http_fetch_check`, `web_archive_snapshot`.
- Weak (recorded, never sufficient on its own): `git_commit`, `self_reported`, `file_timestamp`.

See `docs/forecast_publication_protocol.md`.

## Operations

- `operational_runs`: `{run_id, delivery_date, product_id, attempted_at_utc, status: success|failed|skipped, forecast_id?, message?, run_url?}`. Failed runs make a day appear as **failed** rather than silently missing.
- `operational_status`: pipeline `state` (`not_active | demonstration | operational | degraded | failed`), `last_successful_update_utc`, `last_attempt_utc`, `message`, `live_tracking_start_date` (null = not started) and `selection_policy: "first_eligible_operational"`.

## Model registry

The registry is `models[]` with `{model_id, name, family, description, is_baseline, versions[] {model_version (semver), status: operational|experimental|retired|baseline, released_at_utc?, training_window?, features_summary?, source_commit?, notes?}}`. Every forecast must reference a registered `model_id@model_version`.

## Offline evaluation

- `evaluation/offline/index.json` → `experiments[]` with `experiment_id`, `title`, `description`, `method` (`walk_forward | rolling_origin | expanding_window | holdout`), `information_cutoff` (`issue_time_local`, `day_offset`, `description`), `retraining`, `train_period`, `test_period` (must not overlap), `data_availability_assumptions[]`, `baseline`, `models[]`, `predictions_file`, `source_commit` and `generated_at_utc`.
- `predictions_file` is **columnar**: `delivery_start_utc[]`, `delivery_date[]`, `period[]`, `actual[]`, `predictions{"model@version": []}`. Arrays are equal length and strictly chronological. The dashboard computes all metrics with `src/lib/market/metrics.ts` on the common intersection of non-null values.

## Market time series

`market/timeseries.json` holds `indicators[]` (`id`, `label`, `unit`, `category`, `status: available|demo|planned`, `source`, `source_url`, `description`), `delivery_start_utc[]` and `values{indicator_id: []}`. Indicators with `status: planned` may have no values.

## Prepared public datasets (`<base>/data/cyprus-dam/v1/`)

`prepare-data` copies source files verbatim and adds derived files:
- `manifest.json`
- `forecasts/index.json` and `index.csv`: metadata, publication status, live eligibility and informational errors
- `forecasts/latest.json`
- per-forecast `.csv`
- `actuals/index.json` and per-day `.csv`
- `evaluation/live/dataset.json`: per-day live statuses and aligned series

These derived files are regenerated on every build and are not committed.

## Redistribution

Before committing official TSOC data (actuals, market time series), review TSOC's terms for redistributing those reports. Until then, use links and derived evaluation results only, or keep the data out of the public repository.

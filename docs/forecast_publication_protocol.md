# Forecast publication protocol

The purpose of this protocol is to let anyone verify that a forecast counted in **live performance** was publicly available **before** the official day-ahead market (DAM) results, and that its values were never changed afterwards.

## Principles

1. **Immutability.** A published forecast file is never modified or deleted. A new forecast for the same delivery date becomes a new revision (`cydam-YYYY-MM-DD-r02`, …).
2. **Append-only records.** Publication and verification facts are appended as events to `publications/ledger.json`. Existing events are never edited. Corrections are new `notice` events.
3. **Evidence over assertions.** Generation timestamps, file timestamps and git commit timestamps are self-reported. They are recorded, but they **never** prove public availability.
4. **Conservative ordering.** When ordering cannot be established reliably, the forecast is marked unverified and excluded from verified metrics.
5. **Pre-declared selection.** For each delivery date, the first eligible operational forecast is evaluated. Revisions are never selected retrospectively.
6. **Transparency of failures.** Missing, failed, unverified and late days stay visible in all statistics.

## Publication workflow (target design, not yet active)

```
D-1 ~08:00 local                                            D-1 gate closure (13:00, to be verified)
   │                                                                   │
   ├─ 1 Collect official inputs (TSOC reports) + validate              │
   ├─ 2 Run forecasting engine → forecast artifact (+ hash)            │
   ├─ 3 Validate against data contract (schema, grid, hash)            │
   ├─ 4 Commit forecast file + ledger "published" event                │
   ├─ 5 Deploy site (GitHub Actions → Pages)                           │
   ├─ 6 Verify: fetch public URL, compare SHA-256, record evidence ────┤ must happen before the reference time
   │     → append ledger "verified" event                              │
   ▼                                                                   ▼
D-1 afternoon: 7 Collect official results (record first_observed_at_utc)
               8 Evaluate eligible forecast (website build computes live dataset)
               9 Rebuild dashboards
```

### Step 6 — verification evidence

A verification job (a separate GitHub Actions workflow in this repository, triggered after a deployment) should:

1. Request `https://<site>/<base>/data/cyprus-dam/v1/forecasts/YYYY/MM/<forecast_id>.json` without cache.
2. Recompute `values_sha256` from the downloaded file and compare it with the ledger's `published` event.
3. Record the evidence:
   - `http_fetch_check`: HTTP status, response `Date` header and hash match, with `observed_at_utc` set to the response time.
   - `github_pages_deployment` / `github_actions_run`: URL of the deployment or workflow run (GitHub's records carry server-side timestamps that third parties can inspect).
   - Optionally `web_archive_snapshot`: request a snapshot from a public web archive and store its URL. This is independent third-party evidence.
4. Append a `verified` event with `verified_public_at_utc` = the earliest **strong** observation, or `verification_failed` with a note.

The website applies a further conservative rule: the effective verified time is never earlier than the earliest strong evidence observation (`derivePublicationStates`).

## Eligibility for verified live evaluation

Implemented in `src/lib/market/eligibility.ts` and covered by `tests/eligibility.test.ts`. A forecast is **eligible** only if all of the following hold:

| Check | Failing status |
|---|---|
| `role` is `operational` | `not_operational` |
| `data_cutoff_utc ≤ generated_at_utc` | `invalid_timestamps` |
| A `published` ledger event exists | `not_published` |
| Ledger hash equals the file's `values_sha256` | `integrity_error` |
| A `verified` event with ≥ 1 strong evidence item exists | `unverified` / `verification_failed` |
| `verified_public_at_utc ≥ generated_at_utc` | `invalid_timestamps` |
| `verified_public_at_utc < reference time` | `late` |

**Reference time:**
1. `official_published_at_utc` from the actuals file, **only** if `official_timestamp_evidence` documents where it comes from; otherwise
2. **DAM gate closure** of the delivery day (D-1 13:00 Europe/Nicosia, `src/config/market.ts`, to be verified). Results cannot be published before the auction closes, so this is a safe lower bound.

`first_observed_at_utc` (when our collector first saw the results) is **never** used as the reference. Results may have been published earlier than we noticed.

## Selection policy

`first_eligible_operational`: among eligible operational forecasts for a delivery date, choose the one with the earliest effective verified public time (ties go to the lowest revision). The policy is declared in `operations/status.json` and must not change retrospectively. If it is ever changed, the change must apply only from a documented future date.

## Day statuses in the live dataset

| Status | Meaning |
|---|---|
| `evaluated` | Eligible forecast selected and official results available |
| `pending_actuals` | Eligible forecast selected; results not yet available |
| `unverified` | Forecast(s) published, but none verifiably before the reference time |
| `late` | Verified only after the reference time |
| `failed` | Run log shows a failed run and no forecast exists |
| `missing` | No forecast for a day with official results |

## Corrections and withdrawals

- Wrong values: **do not edit**. Publish a new revision and append a `notice` event explaining the issue. The selection policy still evaluates the first eligible revision.
- A corrected official result: add a new actuals revision through a reviewed procedure (planned: versioned files `YYYY-MM-DD.rN.json`), document it, and keep the previous file.

## Why git commit timestamps are not proof

Commit author and committer dates are set by the client and can be arbitrary. Pushes can also happen long after a commit. Only server-side records of public availability, such as deployment records, workflow run logs, independent HTTP retrieval and third-party archives, can establish when content was publicly accessible.

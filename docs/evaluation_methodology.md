# Evaluation methodology

## Two strictly separated evaluation tracks

| | Offline (backtesting) | Live (operational) |
|---|---|---|
| Source | Exported by the forecasting engine (`evaluation/offline/*`) | Published forecasts + ledger + official results |
| Predictions | Retrospective, generated in walk-forward simulation | Exactly as published (immutable) |
| Eligibility | Experiment design (cutoff, train/test split) | Publication evidence before the reference time |
| Page | Offline Model Performance | Live Forecast Performance |

The two are never combined in one metric or chart.

## Offline evaluation requirements (for exported experiments)

- **Chronological evaluation only:** walk-forward, rolling-origin or expanding-window, with no random splits. Validation rejects a `train_period` that overlaps the `test_period`.
- **Information cutoff:** each experiment declares the issue time (for example D-1 08:00 local). Every feature must have a documented publication time at or before the cutoff. If a vintage is unknown, the data are excluded from strict experiments, and any assumed-availability experiment is labelled separately.
- **No look-ahead:** scalers, imputers and feature selection are fitted on training snapshots only. Hyperparameters are chosen on pre-test validation folds.
- **Comparable rankings:** models are ranked only within an experiment, on the **common intersection** of intervals where every compared model and the baseline have predictions. The dashboard enforces this.
- **Baselines:** every experiment declares a baseline (for example the week-ago same-slot price). Skill = 1 − MAE / MAE(baseline).
- **Reporting:** training and testing periods, sample counts, monthly, seasonal, time-of-day and price-regime breakdowns, and error distributions (all computed in the dashboard from the exported predictions).

## Live evaluation

See `docs/forecast_publication_protocol.md` for eligibility and selection. Live metrics pool interval-level errors across evaluated days:
- overall MAE, RMSE, mean bias and R²
- rolling 7, 30 and 90 calendar-day windows ending on each evaluated day
- cumulative (expanding) metrics
- per model version, and per local time of day

Counts reported:

| Indicator | Definition |
|---|---|
| Tracked delivery days | Days from `live_tracking_start_date` to the latest day with results, plus later days that already have a forecast |
| Evaluated days | Days with status `evaluated` |
| Missing or failed days | `missing` + `failed` |
| Publication success rate | Days with ≥ 1 published forecast ÷ tracked days with a determined outcome (excludes `pending_actuals`) |
| Verified forecast coverage | `evaluated` ÷ tracked days with a determined outcome |

## Metric definitions

With error eᵢ = fᵢ − aᵢ over n pairs where both values are present (`src/lib/market/metrics.ts`):

| Metric | Formula | Notes |
|---|---|---|
| MAE | mean(\|eᵢ\|) | Primary metric |
| RMSE | √mean(eᵢ²) | Sensitive to large errors |
| Mean bias error | mean(eᵢ) | Positive means over-forecasting |
| R² | 1 − Σeᵢ² / Σ(aᵢ − ā)² | Undefined (null) if actuals are constant |
| Median AE | median(\|eᵢ\|) | Robust to spikes |
| MAE skill | 1 − MAE_model / MAE_baseline | Computed on identical pairs |

**MAPE is not used.** Prices can be zero or near zero, so percentage errors are undefined or explode.

Regime thresholds are pre-declared in `src/config/market.ts`: zero price ≤ 0.5, low price ≤ 10 and high price ≥ 200 EUR/MWh. They must be revisited against market rules (price floors and caps) and documented if changed.

## Planned extensions

- Probabilistic metrics: pinball loss, interval coverage and width, and PIT/reliability plots when quantile forecasts are operational.
- Statistical comparisons: paired daily-loss Diebold–Mariano tests with serial-correlation adjustment, and block-bootstrap confidence intervals.
- Classification metrics for zero/low-price and spike regimes (precision, recall, Brier score).

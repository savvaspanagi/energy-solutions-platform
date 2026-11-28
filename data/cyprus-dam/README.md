# data/cyprus-dam — production artifacts (source of truth)

This directory receives **genuine** artifacts from the forecasting engine and the publication and verification workflow. It is empty until production integration is approved.

Layout and formats: see [`docs/data_contract.md`](../../docs/data_contract.md).

```
models/registry.json
forecasts/YYYY/MM/cydam-YYYY-MM-DD-rNN.json   # immutable once committed
actuals/YYYY/MM/YYYY-MM-DD.json               # immutable once committed
publications/ledger.json                     # append-only event log
operations/runs.json                         # append-only run log
operations/status.json
evaluation/offline/index.json + <experiment>.json
market/timeseries.json
```

Every file must have `"data_mode": "production"`. Validate with `DATA_MODE=production npm run data:validate`. CI enforces the append-only rules (`npm run data:append-only`).

Do **not** place raw official datasets here until TSOC redistribution permissions have been reviewed.

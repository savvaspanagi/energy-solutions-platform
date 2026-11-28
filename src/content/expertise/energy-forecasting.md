---
title: Energy Forecasting & Analytics
order: 1
icon: chart
status: active
summary: Transparent, leakage-safe forecasting of electricity prices and related quantities, with publicly documented evaluation.
capabilities:
  - Day-ahead electricity price forecasting at 30-minute resolution
  - Point-in-time (information-availability aware) feature pipelines
  - Walk-forward backtesting with strong naïve baselines
  - Probabilistic forecasts and prediction intervals (where available)
  - Verified live forecast performance tracking
relatedProjects:
  - cyprus-dam-forecast
  - analytics-platform
tools:
  - Python (pandas, scikit-learn, gradient boosting) — per research plan
  - Astro, TypeScript and Plotly.js for public dashboards
---
The first public application of the initiative is the [Cyprus day-ahead price forecast](../../cyprus-market/). Its methodology emphasises reproducibility, strict separation of offline and live evaluation, and transparent publication records.

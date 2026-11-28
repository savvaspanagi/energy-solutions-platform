---
name: SAPEL Forecast
module: Forecast
order: 5
icon: chart
domain: digital
mockup: forecast
tagline: Transparent electricity price, generation and demand forecasting.
summary: SAPEL Forecast produces day-ahead price, renewable-generation and demand forecasts at market resolution, with probabilistic outputs, documented information cutoffs and publicly verifiable track records.
menuDescription: Price, generation and demand forecasts with verifiable accuracy.
challenge: Every market and network decision depends on forecasts, yet forecast providers rarely show how their models performed in genuine operation. Backtests that quietly use information unavailable at decision time overstate accuracy, and users have no way to verify the numbers.
capabilities:
  - title: Day-ahead price forecasts
    icon: market
    text: Forecasts for every market time unit of the delivery day, issued before gate closure.
  - title: Renewable generation forecasts
    icon: solar
    text: Site and portfolio forecasts for PV and wind based on numerical weather predictions.
  - title: Demand & net-load forecasts
    icon: building
    text: Consumption and net-load forecasts for portfolios, feeders and supply areas.
  - title: Probabilistic outputs
    icon: layers
    text: Prediction intervals and quantiles that quantify uncertainty for risk-aware decisions.
  - title: Leakage-safe evaluation
    icon: shield
    text: Walk-forward backtesting using only information available at each forecast's cutoff.
  - title: Verifiable live track record
    icon: check
    text: Immutable forecast archive with independently evidenced publication times and live accuracy metrics.
workflow:
  - title: Collect inputs
    text: Official market reports, weather forecasts and client data are collected with their publication times.
  - title: Validate availability
    text: Every input is checked against the forecast's information cutoff to prevent look-ahead bias.
  - title: Forecast
    text: Ensembles of statistical and machine-learning models produce point and probabilistic forecasts.
  - title: Publish and verify
    text: Forecasts are delivered via API and dashboards, archived immutably and evaluated against outcomes.
integrations: [REST API (JSON / CSV), SAPEL MarketDesk, SAPEL GridOps, SAPEL FlexHub, Scheduled file delivery]
deployment: [Forecast-as-a-service, Dedicated models for client portfolios]
value:
  - title: Accuracy you can verify
    text: Live performance is measured only on forecasts demonstrably published before market results.
  - title: Uncertainty made explicit
    text: Probabilistic outputs support better bidding, scheduling and risk management.
  - title: Ready for automation
    text: Consistent, versioned data formats feed directly into optimisation and operations.
industries: [renewable-generators, storage, suppliers, aggregators, system-operators]
related: [marketdesk, flexhub]
demo:
  label: See the public Cyprus day-ahead forecast
  href: cyprus-market/forecast/
faq:
  - q: How is forecast accuracy reported?
    a: Offline backtests and live operational performance are reported separately. Live metrics only include forecasts with independent evidence that they were published before the market results.
  - q: Which resolution do forecasts use?
    a: Forecasts follow the market time unit — 30 minutes in the Cyprus day-ahead market, with correct handling of daylight-saving transitions.
---

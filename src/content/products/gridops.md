---
name: SAPEL GridOps
module: Operate
order: 2
icon: gauge
domain: grid
mockup: ops
tagline: Operational visibility and congestion forecasting for active distribution networks.
summary: GridOps gives control rooms and operations engineers a forward-looking view of the network — estimating conditions where measurements are sparse, forecasting congestion and voltage problems, and preparing flexibility activations before limits are breached.
menuDescription: Network visibility, congestion forecasting and flexibility activation.
challenge: Distribution networks were designed for one-way flows and have limited measurement below the primary substation. As distributed generation and new loads grow, operators need to see — and anticipate — congestion and voltage issues that today are discovered only after customer complaints or equipment alarms.
capabilities:
  - title: State estimation with sparse data
    icon: search
    text: Network conditions estimated from SCADA, smart-meter and forecast data where direct measurements are unavailable.
  - title: Congestion & voltage forecasting
    icon: chart
    text: Day-ahead and intraday forecasts of line loading and voltage at network level, based on weather and DER forecasts.
  - title: Flexibility activation
    icon: flow
    text: Identification of the flexibility needed to relieve constraints and preparation of activation requests to aggregators and customers.
  - title: Outage & switching support
    icon: tower
    text: Assessment of planned outages and switching actions against forecast network conditions.
  - title: Operational dashboards
    icon: gauge
    text: Geographic and single-line views highlighting assets at risk, with drill-down to measured and estimated values.
  - title: Event history & analytics
    icon: database
    text: Every forecast, alert and action stored for post-event analysis and regulatory reporting.
workflow:
  - title: Connect measurements
    text: SCADA, metering and weather data streams are linked to the GridScope network model.
  - title: Estimate and forecast
    text: Current and expected network states are computed on a rolling basis.
  - title: Alert and propose
    text: Anticipated violations trigger alerts with candidate remedial actions, including flexibility.
  - title: Act and learn
    text: Operator decisions are recorded and outcomes compared with forecasts to improve future performance.
integrations: [SCADA / ADMS, Smart-metering head-end systems, Weather forecast services, SAPEL GridScope network model, SAPEL FlexHub, REST API and event streams]
deployment: [Managed cloud service, On-premise / private cloud, Integration with existing control-room systems]
value:
  - title: Fewer surprises in operation
    text: Designed to surface congestion and voltage risks hours or days ahead instead of after the event.
  - title: Flexibility as an operational tool
    text: Makes local flexibility a practical alternative or complement to network reinforcement.
  - title: Visibility where it was missing
    text: Brings low- and medium-voltage conditions into view without waiting for full sensor roll-out.
industries: [system-operators]
related: [gridscope, flexhub, forecast]
faq:
  - q: Do we need new sensors to use GridOps?
    a: No. GridOps is designed to work with existing measurements and smart-meter data; additional sensors improve accuracy where they matter most.
  - q: Does GridOps control field devices?
    a: GridOps prepares recommendations and activation requests; execution stays within your existing control systems and procedures.
---

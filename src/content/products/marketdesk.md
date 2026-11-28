---
name: SAPEL MarketDesk
module: Trade
order: 4
icon: optimise
domain: market
mockup: market
tagline: Bidding, scheduling and portfolio optimisation for electricity market participants.
summary: MarketDesk prepares optimal day-ahead and intraday bids and schedules for generation, storage and supply portfolios — combining forecasts, asset constraints and market rules into auditable decisions, from bid preparation to settlement checks.
menuDescription: Bid optimisation, scheduling and portfolio management.
challenge: Market participants must turn uncertain forecasts into binding bids under tight deadlines, across assets with complex technical constraints. Manual processes in spreadsheets are slow, error-prone and hard to audit — and imbalance costs reveal every weakness after the fact.
capabilities:
  - title: Bid & schedule optimisation
    icon: optimise
    text: Mathematical optimisation of bid curves and schedules across the portfolio, reflecting asset limits, contracts and risk preferences.
  - title: Storage arbitrage strategies
    icon: battery
    text: Charge and discharge plans that balance price spreads, state of charge, cycling limits and degradation.
  - title: Market submission workflows
    icon: doc
    text: Structured preparation, validation and approval of submissions with full audit trail before gate closure.
  - title: Position & imbalance monitoring
    icon: gauge
    text: Live view of contracted positions, forecast deviations and expected imbalance exposure.
  - title: Scenario & risk analysis
    icon: chart
    text: Bids evaluated across price and production scenarios to make risk explicit before committing.
  - title: Settlement checks & reporting
    icon: coins
    text: Market results and settlement data reconciled against schedules, with performance attribution by asset.
workflow:
  - title: Ingest forecasts and positions
    text: Price, production and demand forecasts are combined with contracts and asset availability.
  - title: Optimise
    text: Bids and schedules are generated for each market session within technical and commercial constraints.
  - title: Review and submit
    text: Traders review, adjust and approve submissions through a controlled workflow.
  - title: Reconcile
    text: Results, deviations and settlement outcomes are analysed to refine the next day's strategy.
integrations: [Market operator interfaces (MMS), SAPEL Forecast, SAPEL FlexHub, Metering data (MDMS), Contract and invoicing systems, REST API]
deployment: [Managed cloud service, On-premise / private cloud]
value:
  - title: Better decisions under deadline
    text: Designed to replace manual spreadsheet bidding with optimised, repeatable and auditable processes.
  - title: Lower imbalance exposure
    text: Continuous monitoring of positions against forecasts supports timely corrections.
  - title: Compliance by design
    text: Validation rules and approval workflows reduce submission errors before gate closure.
industries: [renewable-generators, storage, suppliers, aggregators]
related: [forecast, flexhub]
faq:
  - q: Does MarketDesk trade automatically?
    a: The level of automation is configurable — from decision support with manual approval to automated submission within predefined limits.
  - q: Which markets are supported?
    a: MarketDesk is designed around day-ahead and intraday market structures; market-specific rules and interfaces are configured per jurisdiction, starting with Cyprus.
---

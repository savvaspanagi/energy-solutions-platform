---
name: SAPEL FlexHub
module: Aggregate
order: 3
icon: layers
domain: market
mockup: flex
tagline: Aggregation and virtual power plant management for distributed energy resources.
summary: FlexHub connects PV systems, batteries, flexible loads and EV chargers into managed portfolios — handling onboarding, telemetry, baselines, dispatch and revenue allocation so distributed resources can create value in markets and for the grid.
menuDescription: DER aggregation, virtual power plant and flexibility management.
challenge: Distributed resources hold significant flexibility, but each one is too small, too varied and too uncertain to participate in markets or flexibility programmes on its own. Aggregators need reliable telemetry, credible baselines and dispatch that respects every asset's technical limits and its owner's priorities.
capabilities:
  - title: Asset onboarding & registry
    icon: database
    text: Structured onboarding of assets with technical limits, metering, contracts and network connection point.
  - title: Telemetry & control integration
    icon: plug
    text: Integration with inverters, battery management systems, chargers and building controllers through standard protocols and vendor APIs.
  - title: Baselines & flexibility estimation
    icon: chart
    text: Transparent baseline methodologies and forecasts of available flexibility per asset and per portfolio.
  - title: Portfolio optimisation & dispatch
    icon: optimise
    text: Co-optimised schedules across assets, honouring owner preferences, state of charge and network constraints.
  - title: Grid-aware operation
    icon: network
    text: Network limits and operator requests from GridOps taken into account before dispatch instructions are issued.
  - title: Revenue allocation & reporting
    icon: coins
    text: Asset-level performance, delivered flexibility and revenue shares calculated and reported transparently.
workflow:
  - title: Onboard
    text: Assets are registered with their technical limits, metering and owner preferences.
  - title: Forecast
    text: Generation, consumption and available flexibility are forecast for every asset.
  - title: Optimise and dispatch
    text: Portfolio schedules are optimised and dispatched within agreed limits.
  - title: Verify and settle
    text: Delivery is measured against baselines and revenues are allocated to asset owners.
integrations: [Inverter and BMS vendor APIs, OCPP for EV charging, Modbus / SunSpec, Smart-meter data, SAPEL MarketDesk, SAPEL GridOps]
deployment: [Managed cloud service, Edge gateway integration where required]
value:
  - title: Scale from small assets
    text: Designed to make many small resources manageable and marketable as one portfolio.
  - title: Trust through transparency
    text: Clear baselines and asset-level reporting make delivered value verifiable for owners and buyers.
  - title: Value for markets and networks
    text: The same flexibility can support market positions and local network needs without conflicting commitments.
industries: [aggregators, renewable-generators, storage, commercial-industrial, system-operators]
related: [marketdesk, gridops, forecast]
faq:
  - q: Which asset types are supported?
    a: PV inverters, battery storage, EV chargers and controllable loads such as heat pumps and HVAC, provided they can be metered and controlled through a supported interface.
  - q: Can asset owners override dispatch?
    a: Yes. Owner priorities and override rules are configured per asset and respected by the optimisation.
---

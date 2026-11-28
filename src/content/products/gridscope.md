---
name: SAPEL GridScope
module: Plan
order: 1
icon: map
domain: grid
mockup: grid
tagline: Network digital twin for planning, hosting capacity and connection assessment.
summary: GridScope turns GIS, asset and measurement data into a calculation-ready model of the distribution network — so planners can assess connection requests, map hosting capacity and compare reinforcement and flexibility options without rebuilding the model for every study.
menuDescription: Digital twin, hosting capacity and connection assessment.
challenge: Connection requests for PV, storage, heat pumps and EV charging are rising faster than planning teams can assess them. Network data is spread across GIS, asset registers and spreadsheets, low-voltage models are often incomplete, and every study starts by rebuilding the model.
capabilities:
  - title: Calculation-ready network model
    icon: network
    text: Automated model building from GIS and asset data, with topology checks and transparent handling of missing parameters.
  - title: Hosting-capacity maps
    icon: map
    text: Available capacity for generation and load at every node and feeder, recalculated as the network and connections change.
  - title: Automated connection assessment
    icon: check
    text: Rule-based, auditable screening of connection requests with thermal, voltage and protection checks.
  - title: Time-series power flow
    icon: clock
    text: Year-round simulation with load and generation profiles to reveal when and where limits are actually reached.
  - title: Scenario & reinforcement planning
    icon: layers
    text: Electrification and DER scenarios compared against reinforcement, reconfiguration and flexibility alternatives.
  - title: Data-quality monitoring
    icon: shield
    text: Continuous checks that flag inconsistent or missing data before it affects study results.
workflow:
  - title: Import network data
    text: GIS, asset and topology data are imported through standard interfaces or CIM files.
  - title: Validate and complete
    text: Automated checks detect gaps and inconsistencies; documented engineering defaults fill what is missing.
  - title: Calculate and assess
    text: Power-flow, hosting-capacity and connection assessments run on demand or automatically.
  - title: Decide and share
    text: Results are reviewed in an interactive map and exported as reports for applicants and planners.
integrations: [GIS systems, Asset registers, SCADA and substation measurements, Smart-meter data, IEC CIM (61970/61968) model exchange, REST API]
deployment: [Managed cloud service, On-premise / private cloud, Single sign-on and role-based access]
value:
  - title: Faster connection decisions
    text: Designed to reduce the manual effort behind each connection request through automated, repeatable assessments.
  - title: Better use of existing capacity
    text: Time-series analysis reveals capacity that worst-case static studies leave unused.
  - title: Defensible planning
    text: Every result traces back to data, assumptions and calculation settings.
industries: [system-operators, investors]
related: [gridops, flexhub]
faq:
  - q: Does GridScope replace our existing planning software?
    a: Not necessarily. GridScope automates high-volume assessments and data preparation and can exchange models with established planning tools via CIM.
  - q: Can it handle low-voltage networks with limited data?
    a: Yes. Missing parameters are filled with documented defaults and flagged, so results remain usable while data quality improves.
---

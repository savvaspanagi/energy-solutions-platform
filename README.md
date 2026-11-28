# Energy Solutions Platform

Corporate website of **SAPEL Energy Solutions**, an energy technology and engineering company in formation (founders: **Savvas Panagi** and **Petros Ellinas**). It presents three business lines — engineering & consulting, market participation & aggregation, and digital grid & market software (the *SAPEL Grid-to-Market Platform*) — and hosts the public **Cyprus electricity market analytics platform** (Market Insights).

> **Temporary brand:** *SAPEL Energy Solutions* is a working name. The final company name, logo, domain and identity have not been decided, and the company is **not** yet registered. The website presents the intended service and product portfolio for review by the founders (see [docs/positioning.md](docs/positioning.md)).

- **Live site (GitHub Pages):** https://savvaspanagi.github.io/energy-solutions-platform/
- **Tech stack:** [Astro](https://astro.build) (static output) · TypeScript · Tailwind CSS v4 · Preact islands · Plotly.js (basic bundle, lazy-loaded) · Zod · Vitest · GitHub Actions → GitHub Pages
- **Forecasting engine (separate repository):** `savvaspanagi/cyprus-da-market-forecast`. The website only *consumes* its exported artifacts.

## Features

- **Corporate site:**
  - Home, Solutions (3 business lines + detail pages), Products (platform + 5 module pages), Industries (7 segments), About, Milestones and Contact.
  - Mega-menu navigation built from content collections.
- **Identity:** grid-to-market concept. Navy base, teal for the physical grid, amber for markets, IBM Plex typography, a technical hero illustration and captioned illustrative product mockups. No stock imagery and no invented proof points.
- **Cyprus Market platform (Market Insights):**
  - Market Overview
  - Day-Ahead Price Forecast
  - Offline Model Performance
  - Live Forecast Performance
  - Forecast Archive, with a permanent page per forecast
  - Methodology & Data Sources
- **Forecast data rules:**
  - A versioned data contract (Zod + JSON Schemas) and a validation gate before every build.
  - Immutable forecast revisions and an append-only publication ledger.
  - Evidence-based live-eligibility rules.
- **Central configuration:** brand, positioning, URL/base path, navigation and market rules. Old URLs redirect to their new equivalents.
- **Site quality:** light and dark modes, responsive layouts, accessibility basics, SEO (meta tags, Open Graph, JSON-LD, sitemap). The Market Insights data is **clearly labelled demonstration data** until genuine forecasts are connected.

## Quick start

Requires Node.js ≥ 22.12 (see `.nvmrc`).

```bash
npm ci
```

```bash
npm run dev
```

The dev server is at http://localhost:4321/energy-solutions-platform/.

| Command | Purpose |
|---|---|
| `npm run dev` | Prepare data, then start the dev server |
| `npm run build` | Validate and prepare data, build to `dist/`, then check all internal links |
| `npm run preview` | Serve the built site locally |
| `npm test` | Unit tests (validation, DST intervals, versioning, append-only, eligibility, metrics) |
| `npm run check` | TypeScript / Astro type check |
| `npm run data:validate` | Validate source artifacts only (publication gate) |
| `npm run data:append-only` | Verify that published artifacts were not modified (vs `origin/main`) |
| `npm run data:demo` | Write the deterministic demo dataset to `.demo-data/` |
| `npm run schemas:export` | Regenerate the JSON Schemas in `docs/schemas/v1/` |

Data mode: `DATA_MODE=demo` (default, synthetic and labelled) or `DATA_MODE=production` (genuine artifacts from `data/cyprus-dam/`; empty states when none exist).

## Documentation

| Document | Contents |
|---|---|
| [docs/architecture.md](docs/architecture.md) | Structure, pages, adding content/pages/applications, i18n |
| [docs/data_contract.md](docs/data_contract.md) | Versioned artifact formats exchanged with the forecasting engine |
| [docs/forecast_publication_protocol.md](docs/forecast_publication_protocol.md) | Append-only publication, verification evidence, eligibility |
| [docs/evaluation_methodology.md](docs/evaluation_methodology.md) | Offline vs live evaluation, metrics, selection policy |
| [docs/deployment.md](docs/deployment.md) | GitHub Pages, base paths, custom domain, org migration, cross-repo automation |
| [docs/positioning.md](docs/positioning.md) | Business concept, business lines, product family, decisions for the founders |
| [docs/branding.md](docs/branding.md) | Visual identity; changing name, logo, colours, typography |
| [CLAUDE.md](CLAUDE.md) | Rules for AI-assisted development in this repository |

## Status

Phases 1 (website foundation) and 2 (Cyprus Market dashboards with demonstration data) are implemented, followed by a corporate redesign and repositioning. Phase 3 (forecasting engine integration) and Phase 4 (verified live forecasting) require genuine outputs from the forecasting repository and founder approval. Production forecasting automation is **not** active.

## Disclaimer

This platform is an independent initiative and is not an official service of the Transmission System Operator Cyprus (TSOC). Forecasts are informational only and do not guarantee market outcomes.

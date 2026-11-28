# CLAUDE.md — rules for working in this repository

This repository contains the public website and the Cyprus electricity market analytics platform. It is built with Astro, TypeScript, Tailwind CSS v4, Preact islands and Plotly.js, and deployed to GitHub Pages. Read `docs/architecture.md` first.

## Non-negotiable integrity rules
- **Never invent** market data, forecasts, performance figures, company achievements, clients, partnerships, qualifications, biographies or historical milestones. Use visible placeholders (`Placeholder.astro`, `pending:` in founder files) for missing information.
- Service and product pages describe the company's **intended portfolio** in mature, commercial language (see `docs/positioning.md`). They must not contain customer names or logos, testimonials, case studies, awards or quantified performance claims, and value statements are phrased as what solutions are *designed to* deliver. The single concept notice (`site.conceptNotice`) must stay enabled until the founders confirm the company and offerings are operational. Product mockups must keep their "Illustrative interface — not real data" caption.
- **Synthetic data must be labelled.** Demo data is generated only by `scripts/lib/demo.ts`, and every file carries `data_mode: "demo"`. Never mix demo and production data. The validator rejects mixed data, and it must keep doing so.
- **Published forecasts are immutable.** Never edit or delete files under `data/cyprus-dam/forecasts/` or `data/cyprus-dam/actuals/`, or rewrite `publications/ledger.json` / `operations/runs.json`; they are append-only. New forecasts for an existing delivery date are new revisions (`cydam-YYYY-MM-DD-rNN`).
- **Live performance** may only use forecasts with strong publication evidence that predates the reference time (`src/lib/market/eligibility.ts`). Self-reported and git-commit timestamps are never sufficient. Do not weaken these rules, never select revisions by accuracy, and never drop poor or missing days.
- Offline (backtest) and live results must stay strictly separate.
- Never present a past-delivery-day forecast as current.
- Do not use MAPE as a primary metric.

## Technical rules
- Never hardcode absolute paths or the GitHub account in pages. Use `href()` / `dataUrl()` from `src/lib/paths.ts`. The URL and base path live only in `src/config/deployment.ts`.
- Brand and organisation data live only in `src/config/site.ts`. Navigation lives in `src/config/navigation.ts` (menus are built from content collections in `src/lib/menus.ts`) and applications in `src/config/applications.ts`. Business lines, products and industries are content collections under `src/content/`.
- Timestamps are stored in UTC (`…Z`) and presented in Europe/Nicosia. Identify intervals by UTC start; days have 46/48/50 intervals.
- Keep the forecasting engine out of this repository. The website consumes artifacts defined in `docs/data_contract.md`. Schema changes require a version bump, a doc update and `npm run schemas:export`.
- No secrets, credentials, paid services or backend servers. Do not activate production forecasting automation without the founders' approval.
- Do not modify other repositories (including `cyprus-da-market-forecast` and the personal website) without explicit approval.

## Before committing
```bash
npm test && npm run check && npm run build
```
The build runs data validation and the internal link checker. For changes to dashboards or layouts, check them at mobile width (390 px) and in dark mode.

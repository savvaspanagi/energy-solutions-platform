# Architecture

## Overview

The site is a **static website** (Astro, `output: 'static'`). Interactive dashboards are **Preact islands** that fetch prepared JSON at view time. There is no backend server.

```
data/cyprus-dam/ (production source)  ─┐
.demo-data/cyprus-dam/ (generated demo) ┴─► scripts/prepare-data.ts ─► public/data/cyprus-dam/v1/ ─► dashboards (fetch)
                                            │  validate (Zod + cross-checks)                      └─► static pages (build time)
                                            │  derive: forecast index, live dataset, CSVs, manifest
                                            └─ fail build on any error (publication gate)
```

### Technology choices

| Concern | Choice | Why |
|---|---|---|
| Framework | Astro 7, static output | Fast static pages, content collections, islands, GitHub Pages compatible |
| Interactivity | Preact islands | ~4 KB runtime. Keeps filter/state logic maintainable without shipping React |
| Styling | Tailwind CSS v4 + CSS tokens | Design tokens drive light/dark and brand colours from config |
| Charts | Plotly.js **basic** bundle, dynamically imported | Zoom, hover, legend toggling and PNG export. Loaded only on chart pages |
| Validation | Zod 4 (+ exported JSON Schema) | One contract for build, tests and the forecasting engine |
| Dates | Luxon (build/tests), `Intl` (browser) | Correct DST handling with no large client dependency |
| Tests | Vitest | Fast TypeScript-native unit tests |

## Repository structure

```
src/
  config/        site.ts (brand) · deployment.ts (URL/base) · navigation.ts · applications.ts · market.ts
  content/       timeline/ founders/ expertise/ projects/  (Markdown + frontmatter)
  content.config.ts  collection schemas
  i18n/ui.ts     UI strings (English; structure ready for more locales)
  layouts/       BaseLayout (head/SEO/theme/header/footer), MarketLayout (secondary nav, disclaimer)
  components/    layout/ brand/ ui/ about/ expertise/ timeline/ charts/ market/ (Preact dashboards)
  lib/
    paths.ts     base-path aware href()/dataUrl()
    format.ts    Intl formatting in Europe/Nicosia
    time/intervals.ts   DST-aware delivery-day intervals
    market/      schemas · hash · versioning · eligibility · live · metrics · csv · client · build-data · public-types
  pages/         routes (see below)
scripts/         prepare-data · generate-demo-data · lib/validate · lib/demo · check-append-only · check-links · export-schemas
tests/           Vitest suites
data/cyprus-dam/ production artifacts (empty until integration)
docs/            documentation + schemas/v1 JSON Schemas
.github/workflows/  ci.yml, deploy.yml
```

## Routes

| Route | Page |
|---|---|
| `/` | Home: hero, mission/vision, expertise, featured projects, latest forecast, milestones, platform links, contact |
| `/about/` | Story, mission, vision, values, founders |
| `/expertise/`, `/expertise/<id>/` | Capabilities (active vs planned) and detail pages |
| `/timeline/` | Filterable timeline |
| `/contact/` | Contact information (no form, no tracking) |
| `/cyprus-market/` | Platform landing page |
| `/cyprus-market/overview/` | Market overview dashboard |
| `/cyprus-market/forecast/` | Day-ahead forecast dashboard (`?id=<forecast_id>` deep links) |
| `/cyprus-market/offline-performance/` | Backtesting dashboard |
| `/cyprus-market/live-performance/` | Verified live performance |
| `/cyprus-market/archive/`, `/cyprus-market/archive/<forecast_id>/` | Archive and permanent forecast pages |
| `/cyprus-market/methodology/` | Methodology & data sources |

## Common tasks

### Edit or add a page
Create `src/pages/<name>.astro` using `BaseLayout` (or `MarketLayout` for platform pages). Use `href('path/')` for every internal link. Add the page to `src/config/navigation.ts` if it belongs in the menu.

### Add a timeline entry
Add `src/content/timeline/<slug>.md`:
```md
---
title: Short factual title
date: 2027-01-15          # required for completed entries
status: completed         # completed | in-progress | planned
category: model-release   # initiative | website | forecasting-platform | model-release | research | publication | project | company | partnership
link: https://…           # optional
image: images/timeline/x.png   # optional, file in /public
---
One or two factual sentences.
```
Planned entries may use `target: "Q2 2027"` instead of a date. The latest three non-planned entries appear on the home page automatically.

### Update founder profiles
Edit `src/content/founders/<name>.md`. Fill in `position`, `expertise`, `linkedin`, `website`, `email` and `photo` (a file under `public/images/founders/`), and write the biography as the Markdown body. Remove each completed item from `pending:`. Fields listed in `pending` are shown as visible placeholders.

### Add or edit expertise areas and projects
Edit `src/content/expertise/*.md` (status `established | active | research-interest | planned`) or `src/content/projects/*.md`. Set `detailPage: false` to suppress an expertise detail page.

### Add a new application
1. Add an entry to `src/config/applications.ts` (id, href, sections).
2. Create pages under `src/pages/<app>/`. You can reuse `MarketLayout` as a template for a section layout.
3. Add the application to `mainNav`/`footerNav` in `src/config/navigation.ts`.
4. For data-driven apps, add a contract under `docs/`, schemas in `src/lib/<app>/`, and a preparation step.

### Add a new forecasting model
No website code changes are needed. The engine adds the model and version to `models/registry.json`; forecasts and offline experiments reference `model_id@model_version`. Colours follow the order in which models are listed.

## Internationalisation

UI strings live in `src/i18n/ui.ts`; `astro.config.mjs` declares `i18n.locales = ['en']`. To add Greek:
1. Add `el` to `languages` and to the `ui` dictionary.
2. Add `'el'` to `i18n.locales`.
3. Create localised routes under `src/pages/el/` (and localised content via a `lang` field or per-locale folders).
4. Add a language switcher to `Header.astro`.

## Performance and accessibility notes
- Pages without charts ship only the small theme, menu and island scripts. Plotly (≈1.1 MB minified, ≈350 KB gzipped) loads only where a chart renders.
- Fonts are self-hosted (`@fontsource-variable`), so there are no third-party requests.
- There is a skip link, landmark elements, `aria-current` navigation, labelled form controls, chart `aria-label`s with table alternatives, focus-visible outlines and `prefers-reduced-motion` support.

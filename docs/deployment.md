# Deployment

## GitHub Pages (current)

- **Repository:** `savvaspanagi/energy-solutions-platform`
- **URL:** https://savvaspanagi.github.io/energy-solutions-platform/ (base path `/energy-solutions-platform/`)
- **Workflows:**
  - `.github/workflows/deploy.yml` runs on push to `main` and on manual dispatch: tests → append-only check → build (data validation + link check) → deploy to Pages.
  - `.github/workflows/ci.yml` runs on other branches and pull requests: tests, type check, production-data validation, append-only check, build. It never deploys.

### One-time setup

1. **Settings → Pages → Build and deployment → Source: “GitHub Actions”.**
2. Optional repository variables (**Settings → Secrets and variables → Actions → Variables**):
   - `DATA_MODE`: `demo` (default) or `production`.
   - `SITE_URL` / `BASE_PATH`: override `src/config/deployment.ts` without code changes.
3. Merge the development branch into `main`. The first push to `main` triggers the deployment.

### Local build

```bash
npm ci
```

```bash
npm run build
```

```bash
npm run preview
```

The preview serves `dist/` at http://localhost:4321/energy-solutions-platform/.

## URL and base-path configuration

The URL and base path are defined **only** in `src/config/deployment.ts` (`DEFAULT_SITE_URL`, `DEFAULT_BASE_PATH`), which `astro.config.mjs`, SEO tags, robots.txt and the link checker all read. The `SITE_URL` and `BASE_PATH` environment variables override them. Internal links always go through `href()`, so no page contains a hardcoded path.

## Migrations

### To a company GitHub Organization
1. Transfer the repository (**Settings → General → Transfer ownership**), or create `<org>/<repo>` and push.
2. Update `DEFAULT_SITE_URL` to `https://<org>.github.io` and `DEFAULT_BASE_PATH` to `/<repo>/`, or set the repository variables instead.
3. If the repository is `<org>.github.io` (an organization root site), use `BASE_PATH=/`.
4. Update the GitHub links in `src/config/site.ts` (`social`) and in the methodology page's documentation link.
5. Re-enable Pages with **Source: GitHub Actions** in the new repository.

### To a custom domain
1. Configure DNS (a CNAME to `<owner>.github.io`, or apex A/AAAA records per the GitHub documentation).
2. **Settings → Pages → Custom domain**, and enforce HTTPS.
3. Set `DEFAULT_SITE_URL=https://www.example.com` and `DEFAULT_BASE_PATH=/`.
4. Rebuild. This was tested: `BASE_PATH=/ SITE_URL=https://example.org npm run build` passes the link check.

### To another static host (Netlify, Cloudflare Pages, S3…)
Build command `npm run build`, output directory `dist/`, Node 22. Set `SITE_URL`/`BASE_PATH` as environment variables. No server-side features are used.

## Cross-repository updates (future — not active)

Goal: the forecasting engine publishes artifacts to this repository without manual HTML editing and without exposing credentials.

**Recommended design**
1. The forecasting repository runs on a schedule (cron in UTC, with the D-1 local-time window computed in Europe/Nicosia to handle DST).
2. It writes artifacts conforming to `docs/data_contract.md` and validates them against `docs/schemas/v1`.
3. It opens a **pull request** (or pushes to a dedicated `data/forecasts` branch) in this repository, using a **fine-grained personal access token or GitHub App token**:
   - scoped to this single repository;
   - with `contents: write` and `pull_requests: write` only;
   - stored as an encrypted Actions secret in the forecasting repository, never committed.
   A GitHub App installation token (short-lived) is preferred over a PAT once a company organization exists.
4. This repository's CI validates the data (`DATA_MODE=production npm run data:validate`), enforces append-only rules, and auto-merges when checks pass (branch protection on `main`, with required checks).
5. The merge triggers `deploy.yml`. Alternatively, the engine can send a `repository_dispatch` event (`forecast-artifacts-updated`) that `deploy.yml` already listens for.
6. A follow-up **verification workflow** (to be implemented) fetches the deployed artifact, compares hashes, and appends `verified` events to the ledger (see `docs/forecast_publication_protocol.md`).

**Operational safeguards**
- **Idempotency:** a run that finds an existing forecast for the same delivery date, product and model with identical `values_sha256` does nothing. A different forecast becomes a new revision; nothing is ever overwritten.
- **Duplicate executions:** `concurrency` groups in workflows plus the idempotency check above.
- **Scheduling delays:** GitHub cron can be delayed by minutes or more. Schedule well before gate closure and record the actual times. Late forecasts are kept, honestly marked `late`.
- **Data availability delays and failed downloads:** retry with backoff. If inputs remain unavailable, use the documented fallback model or fail visibly and append a `failed` run record. Never publish invented values.
- **Daylight-saving transitions:** all scheduling logic works in UTC with explicit conversion; interval grids have 46/50 periods on transition days.
- **Stale data:** dashboards compare the latest delivery date with today's date in Nicosia at view time and never present a past forecast as current.
- **Secrets:** this repository holds no secrets. Raw proprietary model artifacts stay in the forecasting repository or private storage.

Production forecasting automation must **not** be activated without the founders' approval.

/**
 * Writes deterministic DEMONSTRATION source artifacts to .demo-data/cyprus-dam/
 * (same layout as data/cyprus-dam/). Usage:
 *   npx tsx scripts/generate-demo-data.ts [--now 2026-11-28T10:00:00Z] [--out .demo-data/cyprus-dam]
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { generateDemo } from './lib/demo';
import { actualsPath, forecastPath } from '../src/lib/market/versioning';

export function writeDemo(outDir: string, now?: Date) {
  const demo = generateDemo({ now });
  rmSync(outDir, { recursive: true, force: true });
  const w = (rel: string, data: unknown) => {
    const p = join(outDir, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
  };
  w('models/registry.json', demo.registry);
  for (const f of demo.forecasts) w(forecastPath(f.delivery_date, f.forecast_id), f);
  for (const a of demo.actuals) w(actualsPath(a.delivery_date), a);
  w('publications/ledger.json', demo.ledger);
  w('operations/runs.json', demo.runs);
  w('operations/status.json', demo.status);
  w('evaluation/offline/index.json', demo.offlineIndex);
  for (const p of demo.offlinePredictions) w(`evaluation/offline/${p.experiment_id}.json`, p);
  w('market/timeseries.json', demo.timeseries);
  return demo;
}

const isMain = process.argv[1] && /generate-demo-data\.ts$/.test(process.argv[1]);
if (isMain) {
  const args = process.argv.slice(2);
  const get = (k: string) => {
    const i = args.indexOf(k);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const now = get('--now') ? new Date(get('--now')!) : undefined;
  const out = get('--out') ?? '.demo-data/cyprus-dam';
  const d = writeDemo(out, now);
  console.log(`DEMO data written to ${out}: ${d.forecasts.length} forecasts, ${d.actuals.length} actual days, ${d.ledger.events.length} ledger events.`);
}

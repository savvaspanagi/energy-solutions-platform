/**
 * Exports the data contract (Zod schemas) as JSON Schema files to docs/schemas/v1/ so the
 * forecasting engine (or any producer) can validate artifacts before publishing them.
 * Cross-field rules (interval grid, hashes, revision order) are enforced by `npm run data:validate`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import * as s from '../src/lib/market/schemas';

const out = 'docs/schemas/v1';
mkdirSync(out, { recursive: true });
const entries: [string, z.ZodType][] = [
  ['forecast', s.forecastFile],
  ['actuals', s.actualsFile],
  ['publication-ledger', s.ledgerFile],
  ['operational-runs', s.runsFile],
  ['operational-status', s.statusFile],
  ['model-registry', s.modelRegistryFile],
  ['offline-evaluation-index', s.offlineIndexFile],
  ['offline-predictions', s.offlinePredictionsFile],
  ['market-timeseries', s.marketTimeseriesFile],
];
for (const [name, schema] of entries) {
  const json = z.toJSONSchema(schema, { unrepresentable: 'any', target: 'draft-2020-12' }) as Record<string, unknown>;
  json.$id = `cy-dam/v1/${name}.schema.json`;
  json.title = `CY-DAM data contract v1 — ${name}`;
  writeFileSync(`${out}/${name}.schema.json`, JSON.stringify(json, null, 2) + '\n');
}
console.log(`✔ Exported ${entries.length} JSON Schemas to ${out}`);

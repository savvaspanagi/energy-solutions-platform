/**
 * Build-time (Node) access to the prepared datasets in public/data/cyprus-dam/v1/,
 * used by statically generated pages such as permanent archive URLs.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ForecastIndex, Manifest } from './public-types';
import type { LedgerFile, ModelRegistryFile } from './schemas';

const ROOT = join(process.cwd(), 'public/data/cyprus-dam/v1');

function read<T>(rel: string): T | null {
  const p = join(ROOT, rel);
  return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : null;
}

export function loadForecastIndex(): ForecastIndex {
  const idx = read<ForecastIndex>('forecasts/index.json');
  if (!idx) throw new Error('Prepared data missing — run `npm run data:prepare` before building.');
  return idx;
}
export const loadLedger = () => read<LedgerFile>('publications/ledger.json');
export const loadRegistry = () => read<ModelRegistryFile>('models/registry.json');
export const loadManifest = () => read<Manifest>('manifest.json');
export const loadForecastFile = (rel: string) => read<any>(rel);

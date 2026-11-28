/**
 * Append-only guard for production publication artifacts. Compares data/cyprus-dam/ against a
 * git reference (default: origin/main, override with APPEND_ONLY_BASE_REF or --base <ref>):
 *   - published forecast files and actual-result files may be added but never modified/deleted
 *     (corrections to actuals must be added as new revisions through a documented procedure);
 *   - the publication ledger and the run log may only grow.
 * Run in CI on every pull request and push that touches data/.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { diffAppendOnly, ledgerAppendOnly } from '../src/lib/market/versioning';
import { walk } from './lib/validate';

const ROOT = 'data/cyprus-dam';
const argBase = process.argv.indexOf('--base');
const base = argBase >= 0 ? process.argv[argBase + 1] : process.env.APPEND_ONLY_BASE_REF ?? 'origin/main';

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

try {
  git('rev-parse', '--verify', `${base}^{commit}`);
} catch {
  console.log(`ℹ Base ref "${base}" not available — append-only check skipped.`);
  process.exit(0);
}

const errors: string[] = [];
for (const dir of ['forecasts', 'actuals']) {
  const prefix = `${ROOT}/${dir}/`;
  const listed = git('ls-tree', '-r', '--name-only', base, '--', prefix).split('\n').filter((p) => p.endsWith('.json'));
  const prev = new Map(listed.map((p) => [p, git('show', `${base}:${p}`)]));
  const curr = new Map(walk(join(ROOT, dir)).map((p) => [p, readFileSync(p, 'utf8')]));
  errors.push(...diffAppendOnly(prev, curr));
}
for (const [rel, key] of [['publications/ledger.json', 'events'], ['operations/runs.json', 'runs']] as const) {
  const p = `${ROOT}/${rel}`;
  let prevText: string | null = null;
  try {
    prevText = git('show', `${base}:${p}`);
  } catch {
    /* file did not exist at base */
  }
  if (prevText === null) continue;
  if (!existsSync(p)) {
    errors.push(`${p} was deleted`);
    continue;
  }
  errors.push(...ledgerAppendOnly(JSON.parse(prevText)[key] ?? [], JSON.parse(readFileSync(p, 'utf8'))[key] ?? []).map((e) => `${p}: ${e}`));
}

if (errors.length) {
  console.error(`✖ Append-only violation(s) against ${base}:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`✔ Append-only check passed against ${base}.`);

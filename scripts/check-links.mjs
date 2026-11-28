/**
 * Post-build internal link checker. Verifies that every internal href/src in dist/*.html
 * resolves to a built file and is prefixed with the configured base path.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { deployment } from '../src/config/deployment.ts';

const DIST = 'dist';
// Base path comes from the central deployment config (src/config/deployment.ts).
const BASE = deployment.basePath;
function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
if (!existsSync(DIST)) {
  console.error('dist/ not found — run the build first.');
  process.exit(1);
}
const html = walk(DIST).filter((f) => f.endsWith('.html'));
const errors = [];
let checked = 0;
for (const file of html) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const url = m[1];
    if (/^(https?:|mailto:|tel:|data:|#|javascript:)/.test(url)) continue;
    checked++;
    // Resolve relative links against the page URL (dist/a/b/index.html → BASE + a/b/).
    const pageRel = file.slice(DIST.length + 1).replace(/index\.html$/, '').replace(/\\/g, '/');
    const pageUrl = `http://site${BASE}${pageRel}`;
    const path = decodeURI(new URL(url, pageUrl).pathname);
    if (!path) continue;
    if (!path.startsWith(BASE)) {
      errors.push(`${file}: link "${url}" does not start with base path ${BASE}`);
      continue;
    }
    const rel = path.slice(BASE.length);
    const target = join(DIST, rel);
    const ok = rel === '' ? existsSync(join(DIST, 'index.html')) : existsSync(target) && (statSync(target).isFile() || existsSync(join(target, 'index.html')));
    if (!ok) errors.push(`${file}: broken link "${url}"`);
  }
}
if (errors.length) {
  console.error(`✖ ${errors.length} broken internal link(s):`);
  for (const e of [...new Set(errors)].slice(0, 50)) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`✔ Link check passed: ${checked} internal links across ${html.length} pages (base ${BASE}).`);

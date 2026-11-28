import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { actualsFile, forecastFile, ledgerFile, ledgerEvent } from '../src/lib/market/schemas';
import { makeActuals, makeForecast } from './helpers';
import { loadAndValidate } from '../scripts/lib/validate';
import { writeDemo } from '../scripts/generate-demo-data';
import { forecastPath } from '../src/lib/market/versioning';

describe('forecast schema validation', () => {
  it('accepts a valid forecast (normal and DST days)', () => {
    for (const d of ['2026-06-15', '2026-03-29', '2026-10-25']) expect(forecastFile.safeParse(makeForecast(d)).success).toBe(true);
  });

  it('rejects a forecast with a truncated interval grid', () => {
    const f = makeForecast('2026-10-25');
    f.intervals = f.intervals.slice(0, 48); // silently truncated DST day
    expect(forecastFile.safeParse(f).success).toBe(false);
  });

  it('rejects intervals not aligned to the official grid', () => {
    const f = makeForecast('2026-06-15');
    f.intervals[3] = { ...f.intervals[3], delivery_start_utc: '2026-06-14T22:31:00Z' };
    expect(forecastFile.safeParse(f).success).toBe(false);
  });

  it('rejects a data cutoff after generation time', () => {
    const f = makeForecast('2026-06-15', 1, { timestamps: { data_cutoff_utc: '2026-06-14T06:00:00Z', generated_at_utc: '2026-06-14T05:00:00Z' } });
    expect(forecastFile.safeParse(f).success).toBe(false);
  });

  it('rejects non-UTC timestamps, wrong units and inconsistent ids', () => {
    expect(forecastFile.safeParse({ ...makeForecast('2026-06-15'), timestamps: { data_cutoff_utc: '2026-06-14T08:00:00+03:00', generated_at_utc: '2026-06-14T05:07:00Z' } }).success).toBe(false);
    expect(forecastFile.safeParse({ ...makeForecast('2026-06-15'), unit: 'EUR/kWh' }).success).toBe(false);
    expect(forecastFile.safeParse({ ...makeForecast('2026-06-15'), forecast_id: 'cydam-2026-06-16-r01' }).success).toBe(false);
    expect(forecastFile.safeParse({ ...makeForecast('2026-06-15'), revision: 2 }).success).toBe(false);
  });

  it('rejects crossing quantiles', () => {
    const f = makeForecast('2026-06-15');
    f.intervals[0] = { ...f.intervals[0], p10: 200, p90: 100 };
    expect(forecastFile.safeParse(f).success).toBe(false);
  });

  it('validates actuals, keeping missing (null) distinct from zero', () => {
    const a = makeActuals('2026-06-15', (i) => (i === 3 ? 0 : 50));
    a.intervals[5].price = null;
    expect(actualsFile.safeParse(a).success).toBe(true);
    expect(actualsFile.safeParse(makeActuals('2026-06-15', () => 1, { official_published_at_utc: '2026-06-14T11:00:00Z' })).success).toBe(false); // missing evidence
  });

  it('requires strong evidence for verification events', () => {
    const base = { event_id: 'evt-000001', sequence: 1, forecast_id: 'cydam-2026-06-15-r01', recorded_at_utc: '2026-06-14T05:20:00Z', type: 'verified' as const, verified_public_at_utc: '2026-06-14T05:20:00Z' };
    expect(ledgerEvent.safeParse({ ...base, evidence: [{ kind: 'git_commit', observed_at_utc: base.recorded_at_utc }] }).success).toBe(false);
    expect(ledgerEvent.safeParse({ ...base, evidence: [{ kind: 'github_actions_run', observed_at_utc: base.recorded_at_utc }] }).success).toBe(true);
  });

  it('requires contiguous, chronological ledger events', () => {
    const ev = (seq: number, at: string) => ({ event_id: `evt-00000${seq}`, sequence: seq, forecast_id: 'cydam-2026-06-15-r01', recorded_at_utc: at, type: 'notice' as const });
    const ok = { schema_version: '1.0.0', data_mode: 'production', record_type: 'publication_ledger', events: [ev(1, '2026-06-14T05:00:00Z'), ev(2, '2026-06-14T06:00:00Z')] };
    expect(ledgerFile.safeParse(ok).success).toBe(true);
    expect(ledgerFile.safeParse({ ...ok, events: [ev(1, '2026-06-14T05:00:00Z'), ev(3, '2026-06-14T06:00:00Z')] }).success).toBe(false);
    expect(ledgerFile.safeParse({ ...ok, events: [ev(1, '2026-06-14T07:00:00Z'), ev(2, '2026-06-14T06:00:00Z')] }).success).toBe(false);
  });
});

describe('source directory validation (publication gate)', () => {
  const tmp = () => mkdtempSync(join(tmpdir(), 'cydam-'));
  const write = (root: string, rel: string, data: unknown) => {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), JSON.stringify(data));
  };
  const registry = { schema_version: '1.0.0', data_mode: 'production', record_type: 'model_registry', models: [{ model_id: 'lgbm', name: 'LGBM', family: 'Tree', description: 'x', is_baseline: false, versions: [{ model_version: '1.0.0', status: 'operational' }] }] };

  it('accepts the generated demo dataset', () => {
    const root = tmp();
    writeDemo(root, new Date('2026-11-28T10:00:00Z'));
    const r = loadAndValidate(root, 'demo');
    expect(r.errors).toEqual([]);
    expect(r.artifacts.forecasts.length).toBeGreaterThan(30);
  });

  it('rejects demo data in a production build (no mixing)', () => {
    const root = tmp();
    writeDemo(root, new Date('2026-11-28T10:00:00Z'));
    const r = loadAndValidate(root, 'production');
    expect(r.errors.some((e) => e.includes('must never be mixed'))).toBe(true);
  });

  it('detects tampered forecast values via the SHA-256 hash', () => {
    const root = tmp();
    const f = makeForecast('2026-06-15');
    f.intervals[0].price = 999; // modified after hashing
    write(root, forecastPath(f.delivery_date, f.forecast_id), f);
    write(root, 'models/registry.json', registry);
    expect(loadAndValidate(root, 'production').errors.some((e) => e.includes('values_sha256 mismatch'))).toBe(true);
  });

  it('rejects unknown models and misplaced files', () => {
    const root = tmp();
    const f = makeForecast('2026-06-15', 1, { model: { model_id: 'ghost', model_version: '9.9.9' } });
    write(root, 'forecasts/wrong-place.json', f);
    write(root, 'models/registry.json', registry);
    const errs = loadAndValidate(root, 'production').errors.join('\n');
    expect(errs).toContain('not in models/registry.json');
    expect(errs).toContain('expected path');
  });

  it('returns no errors (only a warning) for an empty production directory', () => {
    const r = loadAndValidate(tmp(), 'production');
    expect(r.errors).toEqual([]);
    expect(r.warnings.length).toBe(1);
  });
});

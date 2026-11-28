import { describe, expect, it } from 'vitest';
import { checkRevisionIntegrity, diffAppendOnly, ledgerAppendOnly, makeForecastId, nextRevision, parseForecastId, forecastPath } from '../src/lib/market/versioning';
import { valuesSha256 } from '../src/lib/market/hash';
import { makeForecast } from './helpers';

describe('forecast identifiers and revisions', () => {
  it('builds and parses permanent identifiers', () => {
    expect(makeForecastId('2026-06-15', 1)).toBe('cydam-2026-06-15-r01');
    expect(makeForecastId('2026-06-15', 123)).toBe('cydam-2026-06-15-r123');
    expect(parseForecastId('cydam-2026-06-15-r07')).toEqual({ deliveryDate: '2026-06-15', revision: 7 });
    expect(parseForecastId('bad')).toBeNull();
    expect(() => makeForecastId('2026-06-15', 0)).toThrow();
  });

  it('assigns new forecasts for the same date as new revisions', () => {
    const ids = ['cydam-2026-06-15-r01', 'cydam-2026-06-15-r02', 'cydam-2026-06-16-r01'];
    expect(nextRevision('2026-06-15', ids)).toBe(3);
    expect(nextRevision('2026-06-17', ids)).toBe(1);
  });

  it('stores forecasts under year/month paths', () => {
    expect(forecastPath('2026-06-15', 'cydam-2026-06-15-r01')).toBe('forecasts/2026/06/cydam-2026-06-15-r01.json');
  });

  it('detects duplicate ids, gaps and out-of-order revisions', () => {
    const a = { forecast_id: 'cydam-2026-06-15-r01', delivery_date: '2026-06-15', revision: 1, generated_at_utc: '2026-06-14T05:00:00Z' };
    const b = { forecast_id: 'cydam-2026-06-15-r03', delivery_date: '2026-06-15', revision: 3, generated_at_utc: '2026-06-14T06:00:00Z' };
    expect(checkRevisionIntegrity([a, a]).some((e) => e.includes('duplicate'))).toBe(true);
    expect(checkRevisionIntegrity([a, b]).some((e) => e.includes('contiguous'))).toBe(true);
    const c = { ...b, forecast_id: 'cydam-2026-06-15-r02', revision: 2, generated_at_utc: '2026-06-14T04:00:00Z' };
    expect(checkRevisionIntegrity([a, c]).some((e) => e.includes('generation order'))).toBe(true);
    expect(checkRevisionIntegrity([a, { ...c, generated_at_utc: '2026-06-14T07:00:00Z' }])).toEqual([]);
  });
});

describe('append-only guarantees', () => {
  it('allows new files but rejects modified or deleted published files', () => {
    const prev = new Map([['forecasts/2026/06/a.json', 'X'], ['forecasts/2026/06/b.json', 'Y']]);
    expect(diffAppendOnly(prev, new Map([...prev, ['forecasts/2026/06/c.json', 'Z']]))).toEqual([]);
    expect(diffAppendOnly(prev, new Map([['forecasts/2026/06/a.json', 'X2'], ['forecasts/2026/06/b.json', 'Y']]))[0]).toContain('modified');
    expect(diffAppendOnly(prev, new Map([['forecasts/2026/06/a.json', 'X']]))[0]).toContain('deleted');
  });

  it('only allows the ledger to grow', () => {
    const e = [{ a: 1 }, { a: 2 }];
    expect(ledgerAppendOnly(e, [...e, { a: 3 }])).toEqual([]);
    expect(ledgerAppendOnly(e, [{ a: 1 }])[0]).toContain('shrank');
    expect(ledgerAppendOnly(e, [{ a: 1 }, { a: 99 }])[0]).toContain('modified');
  });

  it('hash changes whenever any published value changes', () => {
    const f = makeForecast('2026-06-15');
    const h = valuesSha256(f.intervals);
    expect(valuesSha256(f.intervals)).toBe(h);
    const g = structuredClone(f.intervals);
    g[10].price += 0.01;
    expect(valuesSha256(g)).not.toBe(h);
  });
});

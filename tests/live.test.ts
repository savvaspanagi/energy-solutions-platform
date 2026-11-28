import { beforeEach, describe, expect, it } from 'vitest';
import { buildLiveDays } from '../src/lib/market/live';
import { makeActuals, makeForecast, published, resetSeq, verified } from './helpers';

const gate = { localTime: '13:00', dayOffset: -1 };

describe('live dataset construction', () => {
  beforeEach(resetSeq);

  it('includes evaluated, missing, failed, unverified, late and pending days', () => {
    const d = (n: number) => `2026-06-${String(n).padStart(2, '0')}`;
    const ok = makeForecast(d(10), 1, { timestamps: { data_cutoff_utc: '2026-06-09T05:00:00Z', generated_at_utc: '2026-06-09T05:07:00Z' } });
    const unver = makeForecast(d(13), 1, { timestamps: { data_cutoff_utc: '2026-06-12T05:00:00Z', generated_at_utc: '2026-06-12T05:07:00Z' } });
    const late = makeForecast(d(14), 1, { timestamps: { data_cutoff_utc: '2026-06-13T05:00:00Z', generated_at_utc: '2026-06-13T05:07:00Z' } });
    const pending = makeForecast(d(16), 1, { timestamps: { data_cutoff_utc: '2026-06-15T05:00:00Z', generated_at_utc: '2026-06-15T05:07:00Z' } });
    const events = [
      published(ok, '2026-06-09T05:10:00Z'),
      verified(ok, '2026-06-09T05:20:00Z'),
      published(unver, '2026-06-12T05:10:00Z'),
      published(late, '2026-06-13T05:10:00Z'),
      verified(late, '2026-06-13T10:30:00Z'),
      published(pending, '2026-06-15T05:10:00Z'),
      verified(pending, '2026-06-15T05:20:00Z'),
    ];
    const actuals = [10, 11, 12, 13, 14, 15].map((n) => makeActuals(d(n), (i) => 100 + i + 5));
    const r = buildLiveDays({
      forecasts: [ok, unver, late, pending],
      actuals,
      ledgerEvents: events,
      runs: [{ run_id: 'r', delivery_date: d(12), product_id: 'd1-0800', attempted_at_utc: '2026-06-11T05:00:00Z', status: 'failed' }],
      trackingStartDate: d(10),
      gateClosure: gate,
      horizonDate: d(16),
    });
    const status = Object.fromEntries(r.days.map((x) => [x.delivery_date, x.status]));
    expect(status).toEqual({
      [d(10)]: 'evaluated',
      [d(11)]: 'missing',
      [d(12)]: 'failed',
      [d(13)]: 'unverified',
      [d(14)]: 'late',
      [d(15)]: 'missing',
      [d(16)]: 'pending_actuals',
    });
    const ev = r.days.find((x) => x.status === 'evaluated')!;
    expect(ev.forecast![0]).toBe(100);
    expect(ev.actual![0]).toBe(105);
  });

  it('returns no days when live tracking has not started', () => {
    const r = buildLiveDays({ forecasts: [], actuals: [], ledgerEvents: [], runs: [], trackingStartDate: null, gateClosure: gate, horizonDate: '2026-06-16' });
    expect(r.days).toEqual([]);
  });

  it('never alters forecast values when aligning with actuals', () => {
    const f = makeForecast('2026-06-10', 1, { timestamps: { data_cutoff_utc: '2026-06-09T05:00:00Z', generated_at_utc: '2026-06-09T05:07:00Z' } });
    const before = JSON.stringify(f);
    const a = makeActuals('2026-06-10');
    a.intervals[0].price = null;
    buildLiveDays({ forecasts: [f], actuals: [a], ledgerEvents: [published(f, '2026-06-09T05:10:00Z'), verified(f, '2026-06-09T05:20:00Z')], runs: [], trackingStartDate: '2026-06-10', gateClosure: gate, horizonDate: '2026-06-10' });
    expect(JSON.stringify(f)).toBe(before);
  });
});

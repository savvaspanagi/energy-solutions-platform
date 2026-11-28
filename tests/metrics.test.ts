import { describe, expect, it } from 'vitest';
import { commonIndices, computeMetrics, cumulativeMetrics, histogram, maeSkill, metricsByGroup, rollingMetrics, seasonOfMonth } from '../src/lib/market/metrics';

describe('error metrics', () => {
  it('computes MAE, RMSE, MBE, R² and median AE', () => {
    const m = computeMetrics([2, 4, 6, 8], [1, 5, 5, 10]);
    // errors: 1, -1, 1, -2
    expect(m.n).toBe(4);
    expect(m.mae).toBeCloseTo(1.25);
    expect(m.rmse).toBeCloseTo(Math.sqrt(7 / 4));
    expect(m.mbe).toBeCloseTo(-0.25);
    expect(m.medae).toBeCloseTo(1);
    // actual mean 5.25; SStot = 40.75; SSres = 7
    expect(m.r2).toBeCloseTo(1 - 7 / 40.75);
  });

  it('handles zero actual prices (no percentage metrics)', () => {
    const m = computeMetrics([0, 5, 0], [0, 0, 0]);
    expect(m.mae).toBeCloseTo(5 / 3);
    expect(m.r2).toBeNull(); // zero variance in actuals
    expect(Object.keys(m)).not.toContain('mape');
  });

  it('excludes missing values and counts them', () => {
    const m = computeMetrics([1, null, 3, NaN], [1, 2, null, 4]);
    expect(m.n).toBe(1);
    expect(m.n_missing).toBe(3);
    expect(m.mae).toBe(0);
  });

  it('returns nulls for empty input', () => {
    expect(computeMetrics([], []).mae).toBeNull();
  });

  it('rejects mismatched lengths', () => {
    expect(() => computeMetrics([1], [1, 2])).toThrow();
  });

  it('computes skill relative to a baseline', () => {
    expect(maeSkill(8, 10)).toBeCloseTo(0.2);
    expect(maeSkill(12, 10)).toBeCloseTo(-0.2);
    expect(maeSkill(5, 0)).toBeNull();
  });

  it('finds common indices across series for fair comparison', () => {
    expect(commonIndices([1, null, 3, 4], [1, 2, null, 4], [0, 0, 0, 0])).toEqual([0, 3]);
  });

  it('groups metrics', () => {
    const g = metricsByGroup(['a', 'a', 'b'], [1, 3, 10], [0, 0, 0]);
    expect(g.get('a')!.mae).toBe(2);
    expect(g.get('b')!.mae).toBe(10);
  });

  it('computes rolling calendar-window and cumulative metrics', () => {
    const days = [
      { date: '2026-01-01', forecast: [1], actual: [0] },
      { date: '2026-01-02', forecast: [3], actual: [0] },
      { date: '2026-01-05', forecast: [5], actual: [0] },
    ];
    const r = rollingMetrics(days, 2);
    expect(r[1].metrics.mae).toBe(2); // Jan 1 + Jan 2
    expect(r[2].metrics.mae).toBe(5); // Jan 4–5 window contains only Jan 5
    expect(cumulativeMetrics(days)[2].metrics.mae).toBe(3);
  });

  it('builds histograms and seasons', () => {
    const h = histogram([-5, 1, 2, 12], 10);
    expect(h.counts.reduce((a, b) => a + b, 0)).toBe(4);
    expect(seasonOfMonth(1)).toBe('Winter');
    expect(seasonOfMonth(7)).toBe('Summer');
    expect(seasonOfMonth(10)).toBe('Autumn');
  });
});

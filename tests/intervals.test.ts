import { describe, expect, it } from 'vitest';
import { deliveryIntervals, expectedIntervalCount, localTimeOnOffsetDay, deliveryDateOf } from '../src/lib/time/intervals';

describe('delivery-day intervals (Europe/Nicosia, 30 min)', () => {
  it('has 48 intervals on a normal day starting at local midnight', () => {
    const iv = deliveryIntervals('2026-06-15');
    expect(iv).toHaveLength(48);
    expect(iv[0]).toEqual({ period: 1, delivery_start_utc: '2026-06-14T21:00:00Z', delivery_end_utc: '2026-06-14T21:30:00Z' }); // EEST = UTC+3
    expect(iv[47].delivery_end_utc).toBe('2026-06-15T21:00:00Z');
  });

  it('has 46 intervals on the spring-forward day (last Sunday of March)', () => {
    expect(expectedIntervalCount('2026-03-29')).toBe(46);
    const iv = deliveryIntervals('2026-03-29');
    expect(iv[0].delivery_start_utc).toBe('2026-03-28T22:00:00Z'); // EET = UTC+2
    expect(iv.at(-1)!.delivery_end_utc).toBe('2026-03-29T21:00:00Z'); // EEST
  });

  it('has 50 intervals on the fall-back day (last Sunday of October)', () => {
    expect(expectedIntervalCount('2026-10-25')).toBe(50);
    const iv = deliveryIntervals('2026-10-25');
    expect(iv[0].delivery_start_utc).toBe('2026-10-24T21:00:00Z');
    expect(iv.at(-1)!.delivery_end_utc).toBe('2026-10-25T22:00:00Z');
    // UTC starts are unique even though local wall-clock 03:00–04:00 repeats
    expect(new Set(iv.map((x) => x.delivery_start_utc)).size).toBe(50);
  });

  it('intervals are contiguous with sequential periods', () => {
    for (const d of ['2026-03-29', '2026-07-01', '2026-10-25']) {
      const iv = deliveryIntervals(d);
      iv.forEach((x, i) => {
        expect(x.period).toBe(i + 1);
        if (i > 0) expect(x.delivery_start_utc).toBe(iv[i - 1].delivery_end_utc);
      });
    }
  });

  it('computes gate closure on D-1 in local time', () => {
    expect(localTimeOnOffsetDay('2026-06-15', '13:00', -1)).toBe('2026-06-14T10:00:00Z');
    expect(localTimeOnOffsetDay('2026-12-15', '13:00', -1)).toBe('2026-12-14T11:00:00Z');
  });

  it('maps UTC instants to the local delivery date', () => {
    expect(deliveryDateOf('2026-06-14T21:00:00Z')).toBe('2026-06-15');
    expect(deliveryDateOf('2026-06-14T20:59:00Z')).toBe('2026-06-14');
  });
});

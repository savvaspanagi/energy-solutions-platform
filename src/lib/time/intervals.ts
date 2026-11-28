/**
 * Delivery-day interval utilities for the Cyprus DAM.
 *
 * A delivery day D is the LOCAL calendar day in Europe/Nicosia. With a 30-minute market time
 * unit a normal day has 48 intervals; the spring-forward day (last Sunday of March) has 46 and
 * the fall-back day (last Sunday of October) has 50. Intervals are identified by their UTC
 * start instant — never by local wall-clock labels, which repeat on fall-back days.
 *
 * NOTE: The official TSOC convention for numbering periods on DST days must be verified
 * (see docs/data_contract.md). This module derives intervals from absolute time, which is
 * unambiguous regardless of how the official reports label them.
 */
import { DateTime } from 'luxon';

export interface DeliveryInterval {
  /** 1-based sequential period number within the delivery day. */
  period: number;
  delivery_start_utc: string;
  delivery_end_utc: string;
}

export const DEFAULT_TZ = 'Europe/Nicosia';

/** Format a Luxon DateTime as a canonical UTC ISO string "YYYY-MM-DDTHH:mm:ssZ". */
export function toUtcIso(dt: DateTime): string {
  return dt.toUTC().toFormat("yyyy-LL-dd'T'HH:mm:ss'Z'");
}

/** UTC instants bounding the local delivery day [start, end). */
export function deliveryDayBounds(deliveryDate: string, tz = DEFAULT_TZ): { start: DateTime; end: DateTime } {
  const start = DateTime.fromISO(deliveryDate, { zone: tz }).startOf('day');
  if (!start.isValid) throw new Error(`Invalid delivery date: ${deliveryDate}`);
  const end = start.plus({ days: 1 }).startOf('day');
  return { start, end };
}

/** Expected number of intervals for a delivery day. */
export function expectedIntervalCount(deliveryDate: string, tz = DEFAULT_TZ, minutes = 30): number {
  const { start, end } = deliveryDayBounds(deliveryDate, tz);
  const totalMinutes = end.toMillis() / 60000 - start.toMillis() / 60000;
  return Math.round(totalMinutes / minutes);
}

/** Generate the ordered list of market intervals for a delivery day. */
export function deliveryIntervals(deliveryDate: string, tz = DEFAULT_TZ, minutes = 30): DeliveryInterval[] {
  const { start, end } = deliveryDayBounds(deliveryDate, tz);
  const out: DeliveryInterval[] = [];
  let cursor = start.toUTC();
  const endMs = end.toMillis();
  let period = 1;
  while (cursor.toMillis() < endMs) {
    const next = cursor.plus({ minutes });
    out.push({ period, delivery_start_utc: toUtcIso(cursor), delivery_end_utc: toUtcIso(next) });
    cursor = next;
    period += 1;
  }
  return out;
}

/** Local delivery date (YYYY-MM-DD) that contains a given UTC instant. */
export function deliveryDateOf(utcIso: string, tz = DEFAULT_TZ): string {
  return DateTime.fromISO(utcIso, { zone: 'utc' }).setZone(tz).toISODate()!;
}

/**
 * UTC instant of a local clock time relative to the delivery date
 * (e.g. gate closure 13:00 local on D-1 → dayOffset -1).
 */
export function localTimeOnOffsetDay(deliveryDate: string, localTime: string, dayOffset: number, tz = DEFAULT_TZ): string {
  const [h, m] = localTime.split(':').map(Number);
  const dt = DateTime.fromISO(deliveryDate, { zone: tz })
    .plus({ days: dayOffset })
    .set({ hour: h, minute: m, second: 0, millisecond: 0 });
  return toUtcIso(dt);
}

/** Today's date in the market time zone. */
export function todayLocal(tz = DEFAULT_TZ, now: Date = new Date()): string {
  return DateTime.fromJSDate(now).setZone(tz).toISODate()!;
}

/** Add days to a local date string. */
export function addDays(date: string, days: number): string {
  return DateTime.fromISO(date, { zone: 'utc' }).plus({ days }).toISODate()!;
}

/** Inclusive list of local dates between start and end. */
export function dateRange(start: string, end: string): string[] {
  const out: string[] = [];
  let d = start;
  while (d <= end) {
    out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

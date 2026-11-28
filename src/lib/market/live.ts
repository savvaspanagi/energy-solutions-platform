/**
 * Builds the live performance dataset: one record per tracked delivery day, including
 * missing, failed, unverified and late days — poor or missing days are never dropped.
 */
import type { ActualsFile, ForecastFile, LedgerEvent, RunsFile } from './schemas';
import { assessEligibility, derivePublicationStates, selectForecast, type EligibilityResult } from './eligibility';
import { dateRange, localTimeOnOffsetDay } from '../time/intervals';
import type { LiveDataset, LiveDay } from './public-types';

export interface LiveInputs {
  forecasts: ForecastFile[];
  actuals: ActualsFile[];
  ledgerEvents: LedgerEvent[];
  runs: RunsFile['runs'];
  trackingStartDate: string | null;
  gateClosure: { localTime: string; dayOffset: number };
  /** Last delivery date to consider (e.g. tomorrow in Nicosia). */
  horizonDate: string;
}

export interface LiveBuildResult {
  days: LiveDay[];
  eligibility: Map<string, EligibilityResult>;
  selected: Set<string>;
  trackingEndDate: string | null;
}

export function buildLiveDays(inp: LiveInputs): LiveBuildResult {
  const pub = derivePublicationStates(inp.ledgerEvents);
  const actualsByDate = new Map(inp.actuals.map((a) => [a.delivery_date, a]));
  const forecastsByDate = new Map<string, ForecastFile[]>();
  for (const f of inp.forecasts) {
    const l = forecastsByDate.get(f.delivery_date) ?? [];
    l.push(f);
    forecastsByDate.set(f.delivery_date, l);
  }
  const eligibility = new Map<string, EligibilityResult>();
  const gate = (d: string) => localTimeOnOffsetDay(d, inp.gateClosure.localTime, inp.gateClosure.dayOffset);

  // Assess every forecast (also outside the tracking window, for the archive).
  for (const f of inp.forecasts) {
    const a = actualsByDate.get(f.delivery_date);
    eligibility.set(f.forecast_id, assessEligibility(f, pub.get(f.forecast_id), a ? a.publication : null, gate(f.delivery_date)));
  }

  const selected = new Set<string>();
  if (!inp.trackingStartDate) return { days: [], eligibility, selected, trackingEndDate: null };

  // Tracked period: from the start date through the last date with official results;
  // later dates are included only when a forecast exists (pending results).
  const actualDates = inp.actuals.map((a) => a.delivery_date).filter((d) => d >= inp.trackingStartDate!).sort();
  const lastActual = actualDates.at(-1) ?? null;
  const forecastDates = [...forecastsByDate.keys()].filter((d) => d >= inp.trackingStartDate! && d <= inp.horizonDate).sort();
  const end = [lastActual, forecastDates.at(-1) ?? null].filter((d): d is string => !!d).sort().at(-1) ?? null;
  if (!end) return { days: [], eligibility, selected, trackingEndDate: null };

  const failedRuns = new Set(inp.runs.filter((r) => r.status === 'failed').map((r) => r.delivery_date));
  const days: LiveDay[] = [];

  for (const date of dateRange(inp.trackingStartDate, end)) {
    const candidates = forecastsByDate.get(date) ?? [];
    const actual = actualsByDate.get(date) ?? null;
    const results = candidates.map((meta) => ({ meta, elig: eligibility.get(meta.forecast_id)! }));
    const ref = results[0]?.elig ?? assessEligibilityRefOnly(actual, gate(date));
    const base: LiveDay = {
      delivery_date: date,
      status: 'missing',
      candidate_count: candidates.length,
      selected_forecast_id: null,
      model_id: null,
      model_version: null,
      verified_public_at_utc: null,
      reference_time_utc: ref.reference_time_utc,
      reference_basis: ref.reference_basis,
      actuals_first_observed_at_utc: actual?.publication.first_observed_at_utc ?? null,
      notes: [],
    };

    if (candidates.length === 0) {
      if (!actual && date > (lastActual ?? '')) continue; // future day without forecast: not yet due
      base.status = failedRuns.has(date) ? 'failed' : 'missing';
      base.notes.push(base.status === 'failed' ? 'forecasting run failed — no forecast published' : 'no forecast published');
      days.push(base);
      continue;
    }

    const chosen = selectForecast(results);
    if (!chosen) {
      base.status = results.some((r) => r.elig.status === 'late') ? 'late' : 'unverified';
      base.notes.push(...new Set(results.flatMap((r) => r.elig.reasons)));
      days.push(base);
      continue;
    }

    selected.add(chosen.forecast_id);
    const elig = eligibility.get(chosen.forecast_id)!;
    base.selected_forecast_id = chosen.forecast_id;
    base.model_id = chosen.model.model_id;
    base.model_version = chosen.model.model_version;
    base.verified_public_at_utc = elig.verified_public_at_utc;

    const full = candidates.find((c) => c.forecast_id === chosen.forecast_id)!;
    if (!actual) {
      base.status = 'pending_actuals';
      days.push(base);
      continue;
    }
    const actualByStart = new Map(actual.intervals.map((iv) => [iv.delivery_start_utc, iv.price]));
    base.status = 'evaluated';
    base.delivery_start_utc = full.intervals.map((iv) => iv.delivery_start_utc);
    base.forecast = full.intervals.map((iv) => iv.price);
    base.actual = full.intervals.map((iv) => actualByStart.get(iv.delivery_start_utc) ?? null);
    days.push(base);
  }

  return { days, eligibility, selected, trackingEndDate: end };
}

function assessEligibilityRefOnly(actual: ActualsFile | null, gateUtc: string) {
  if (actual?.publication.official_published_at_utc && actual.publication.official_timestamp_evidence) {
    return { reference_time_utc: actual.publication.official_published_at_utc, reference_basis: 'official_timestamp' as const };
  }
  return { reference_time_utc: gateUtc, reference_basis: 'gate_closure_lower_bound' as const };
}

export function toLiveDataset(r: LiveBuildResult, meta: Omit<LiveDataset, 'days' | 'tracking_end_date'>): LiveDataset {
  return { ...meta, tracking_end_date: r.trackingEndDate, days: r.days };
}

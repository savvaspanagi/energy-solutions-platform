import { beforeEach, describe, expect, it } from 'vitest';
import { assessEligibility, derivePublicationStates, referenceTime, selectForecast } from '../src/lib/market/eligibility';
import { localTimeOnOffsetDay } from '../src/lib/time/intervals';
import { makeForecast, published, resetSeq, verified } from './helpers';

const DATE = '2026-06-15';
const GATE = localTimeOnOffsetDay(DATE, '13:00', -1); // 2026-06-14T10:00:00Z
const noActuals = null;

describe('live evaluation eligibility', () => {
  beforeEach(resetSeq);

  it('is eligible when verified public (strong evidence) before gate closure', () => {
    const f = makeForecast(DATE);
    const s = derivePublicationStates([published(f, '2026-06-14T05:10:00Z'), verified(f, '2026-06-14T05:20:00Z')]);
    const r = assessEligibility(f, s.get(f.forecast_id), noActuals, GATE);
    expect(r.eligible).toBe(true);
    expect(r.reference_basis).toBe('gate_closure_lower_bound');
  });

  it('is NOT eligible with only a self-reported generation time', () => {
    const f = makeForecast(DATE);
    const s = derivePublicationStates([published(f, '2026-06-14T05:10:00Z')]);
    expect(assessEligibility(f, s.get(f.forecast_id), noActuals, GATE).status).toBe('unverified');
  });

  it('ignores verification backed only by git commit timestamps', () => {
    const f = makeForecast(DATE);
    const s = derivePublicationStates([published(f, '2026-06-14T05:10:00Z'), verified(f, '2026-06-14T05:20:00Z', 'git_commit')]);
    expect(s.get(f.forecast_id)!.status).toBe('pending');
    expect(assessEligibility(f, s.get(f.forecast_id), noActuals, GATE).eligible).toBe(false);
  });

  it('is late when verified only after the reference time', () => {
    const f = makeForecast(DATE);
    const s = derivePublicationStates([published(f, '2026-06-14T05:10:00Z'), verified(f, '2026-06-14T10:30:00Z')]);
    expect(assessEligibility(f, s.get(f.forecast_id), noActuals, GATE).status).toBe('late');
  });

  it('never uses the first-observed time of results as the reference', () => {
    // Results first observed late (12:00Z) — but they might have been published earlier,
    // so a forecast verified at 11:00Z (after gate closure) must still be excluded.
    const f = makeForecast(DATE);
    const s = derivePublicationStates([published(f, '2026-06-14T10:50:00Z'), verified(f, '2026-06-14T11:00:00Z')]);
    const r = assessEligibility(f, s.get(f.forecast_id), { official_published_at_utc: null, official_timestamp_evidence: null, first_observed_at_utc: '2026-06-14T12:00:00Z' }, GATE);
    expect(r.eligible).toBe(false);
    expect(r.reference_time_utc).toBe(GATE);
  });

  it('uses the documented official publication time when available', () => {
    const ref = referenceTime({ official_published_at_utc: '2026-06-14T10:45:00Z', official_timestamp_evidence: 'report header', first_observed_at_utc: '2026-06-14T11:00:00Z' }, GATE);
    expect(ref).toEqual({ reference_time_utc: '2026-06-14T10:45:00Z', basis: 'official_timestamp' });
    // without evidence the official timestamp is not trusted
    expect(referenceTime({ official_published_at_utc: '2026-06-14T10:45:00Z', official_timestamp_evidence: null, first_observed_at_utc: '2026-06-14T11:00:00Z' }, GATE).basis).toBe('gate_closure_lower_bound');
  });

  it('cannot claim public availability earlier than the strong evidence', () => {
    const f = makeForecast(DATE);
    const ev = verified(f, '2026-06-14T10:30:00Z');
    ev.verified_public_at_utc = '2026-06-14T05:00:00Z'; // claimed earlier than evidence
    const s = derivePublicationStates([published(f, '2026-06-14T05:10:00Z'), ev]);
    expect(s.get(f.forecast_id)!.verified_public_at_utc).toBe('2026-06-14T10:30:00Z');
    expect(assessEligibility(f, s.get(f.forecast_id), noActuals, GATE).status).toBe('late');
  });

  it('excludes experimental forecasts and hash mismatches', () => {
    const exp = makeForecast(DATE, 1, { role: 'experimental' });
    const s = derivePublicationStates([published(exp, '2026-06-14T05:10:00Z'), verified(exp, '2026-06-14T05:20:00Z')]);
    expect(assessEligibility(exp, s.get(exp.forecast_id), noActuals, GATE).status).toBe('not_operational');

    resetSeq();
    const f = makeForecast(DATE);
    const pub = published(f, '2026-06-14T05:10:00Z');
    pub.values_sha256 = 'a'.repeat(64);
    const s2 = derivePublicationStates([pub, verified(f, '2026-06-14T05:20:00Z')]);
    expect(assessEligibility(f, s2.get(f.forecast_id), noActuals, GATE).status).toBe('integrity_error');
  });
});

describe('operational forecast selection policy', () => {
  beforeEach(resetSeq);

  it('selects the FIRST eligible operational forecast, never the most accurate one', () => {
    const r1 = makeForecast(DATE, 1, {}, () => 500); // terrible forecast, published first
    const r2 = makeForecast(DATE, 2, { timestamps: { data_cutoff_utc: '2026-06-14T07:00:00Z', generated_at_utc: '2026-06-14T07:30:00Z' } }, (i) => 100 + i); // perfect
    const s = derivePublicationStates([
      published(r1, '2026-06-14T05:10:00Z'),
      verified(r1, '2026-06-14T05:20:00Z'),
      published(r2, '2026-06-14T07:35:00Z'),
      verified(r2, '2026-06-14T07:40:00Z'),
    ]);
    const res = [r1, r2].map((meta) => ({ meta, elig: assessEligibility(meta, s.get(meta.forecast_id), null, GATE) }));
    expect(selectForecast(res)!.forecast_id).toBe(r1.forecast_id);
  });

  it('falls back to a later revision only if earlier ones are ineligible', () => {
    const r1 = makeForecast(DATE, 1);
    const r2 = makeForecast(DATE, 2, { timestamps: { data_cutoff_utc: '2026-06-14T07:00:00Z', generated_at_utc: '2026-06-14T07:30:00Z' } });
    const s = derivePublicationStates([published(r1, '2026-06-14T05:10:00Z'), published(r2, '2026-06-14T07:35:00Z'), verified(r2, '2026-06-14T07:40:00Z')]);
    const res = [r1, r2].map((meta) => ({ meta, elig: assessEligibility(meta, s.get(meta.forecast_id), null, GATE) }));
    expect(selectForecast(res)!.forecast_id).toBe(r2.forecast_id);
  });

  it('returns null when nothing is eligible', () => {
    const r1 = makeForecast(DATE, 1);
    expect(selectForecast([{ meta: r1, elig: assessEligibility(r1, undefined, null, GATE) }])).toBeNull();
  });
});

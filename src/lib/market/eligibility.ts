/**
 * Live-evaluation eligibility and forecast selection (see docs/forecast_publication_protocol.md).
 *
 * Core rule: a forecast counts towards VERIFIED live performance only if independent evidence
 * shows it was publicly accessible BEFORE the official day-ahead results could have been
 * published. Self-reported generation timestamps, file timestamps and git commit timestamps
 * are never sufficient.
 *
 * Reference time for "before results were published":
 *   1. the official publication timestamp, if the source itself documents one; otherwise
 *   2. DAM gate closure for the delivery day — a conservative LOWER bound, because results
 *      cannot exist before the auction closes.
 * The first time our collector OBSERVED the results is only an upper bound on their publication
 * time and is therefore never used as the reference.
 */
import { STRONG_EVIDENCE_KINDS, type Evidence, type LedgerEvent } from './schemas';

export type PublicationStatus = 'verified' | 'pending' | 'verification_failed' | 'not_published';

export interface PublicationState {
  forecast_id: string;
  status: PublicationStatus;
  /** When the publisher recorded the publication (self-reported). */
  published_recorded_at_utc: string | null;
  public_url: string | null;
  values_sha256: string | null;
  /** Effective verified public-availability time (conservative), or null. */
  verified_public_at_utc: string | null;
  evidence: Evidence[];
  notes: string[];
}

const isStrong = (e: Evidence) => (STRONG_EVIDENCE_KINDS as readonly string[]).includes(e.kind);
const ms = (s: string) => Date.parse(s);
const maxIso = (a: string, b: string) => (ms(a) >= ms(b) ? a : b);

/** Fold the append-only ledger into the current publication state of each forecast. */
export function derivePublicationStates(events: LedgerEvent[]): Map<string, PublicationState> {
  const states = new Map<string, PublicationState>();
  const get = (id: string): PublicationState => {
    let s = states.get(id);
    if (!s) {
      s = {
        forecast_id: id,
        status: 'not_published',
        published_recorded_at_utc: null,
        public_url: null,
        values_sha256: null,
        verified_public_at_utc: null,
        evidence: [],
        notes: [],
      };
      states.set(id, s);
    }
    return s;
  };

  for (const e of [...events].sort((a, b) => a.sequence - b.sequence)) {
    const s = get(e.forecast_id);
    if (e.evidence) s.evidence.push(...e.evidence);
    switch (e.type) {
      case 'published':
        if (s.published_recorded_at_utc === null) {
          s.published_recorded_at_utc = e.recorded_at_utc;
          s.public_url = e.public_url ?? null;
          s.values_sha256 = e.values_sha256 ?? null;
          if (s.status === 'not_published') s.status = 'pending';
        } else {
          s.notes.push(`duplicate 'published' event ${e.event_id} ignored`);
        }
        break;
      case 'verified': {
        const strong = (e.evidence ?? []).filter(isStrong);
        if (!e.verified_public_at_utc || strong.length === 0) {
          s.notes.push(`verification ${e.event_id} lacks strong evidence and was ignored`);
          break;
        }
        // Conservative: public availability cannot be claimed earlier than the earliest strong observation.
        const earliestObs = strong.map((x) => x.observed_at_utc).sort((a, b) => ms(a) - ms(b))[0];
        const effective = maxIso(e.verified_public_at_utc, earliestObs);
        if (s.verified_public_at_utc === null || ms(effective) < ms(s.verified_public_at_utc)) {
          s.verified_public_at_utc = effective;
        }
        s.status = 'verified';
        break;
      }
      case 'verification_failed':
        if (s.status !== 'verified') s.status = 'verification_failed';
        if (e.note) s.notes.push(e.note);
        break;
      case 'notice':
        if (e.note) s.notes.push(e.note);
        break;
    }
  }
  return states;
}

export type ReferenceBasis = 'official_timestamp' | 'gate_closure_lower_bound';

export interface ActualsPublicationInfo {
  official_published_at_utc: string | null;
  official_timestamp_evidence: string | null;
  first_observed_at_utc: string;
}

/** Reference instant before which a forecast must have been verifiably public. */
export function referenceTime(
  actuals: ActualsPublicationInfo | null,
  gateClosureUtc: string,
): { reference_time_utc: string; basis: ReferenceBasis } {
  if (actuals?.official_published_at_utc && actuals.official_timestamp_evidence) {
    return { reference_time_utc: actuals.official_published_at_utc, basis: 'official_timestamp' };
  }
  return { reference_time_utc: gateClosureUtc, basis: 'gate_closure_lower_bound' };
}

export type EligibilityStatus =
  | 'eligible'
  | 'not_operational'
  | 'not_published'
  | 'unverified'
  | 'verification_failed'
  | 'late'
  | 'integrity_error'
  | 'invalid_timestamps';

export interface ForecastMeta {
  forecast_id: string;
  revision: number;
  delivery_date: string;
  role: 'operational' | 'experimental';
  model: { model_id: string; model_version: string };
  timestamps: { data_cutoff_utc: string; generated_at_utc: string };
  values_sha256: string;
}

export interface EligibilityResult {
  forecast_id: string;
  status: EligibilityStatus;
  eligible: boolean;
  reference_time_utc: string;
  reference_basis: ReferenceBasis;
  verified_public_at_utc: string | null;
  reasons: string[];
}

export function assessEligibility(
  f: ForecastMeta,
  pub: PublicationState | undefined,
  actuals: ActualsPublicationInfo | null,
  gateClosureUtc: string,
): EligibilityResult {
  const ref = referenceTime(actuals, gateClosureUtc);
  const base = {
    forecast_id: f.forecast_id,
    reference_time_utc: ref.reference_time_utc,
    reference_basis: ref.basis,
    verified_public_at_utc: pub?.verified_public_at_utc ?? null,
  };
  const fail = (status: EligibilityStatus, reason: string): EligibilityResult => ({ ...base, status, eligible: false, reasons: [reason] });

  if (f.role !== 'operational') return fail('not_operational', 'experimental forecasts are excluded from live performance');
  if (ms(f.timestamps.data_cutoff_utc) > ms(f.timestamps.generated_at_utc)) {
    return fail('invalid_timestamps', 'data cutoff is after generation time');
  }
  if (!pub || pub.status === 'not_published') return fail('not_published', 'no publication record in the ledger');
  if (pub.values_sha256 && pub.values_sha256 !== f.values_sha256) {
    return fail('integrity_error', 'published values hash does not match the forecast file');
  }
  if (pub.status === 'verification_failed') return fail('verification_failed', 'public availability could not be verified');
  if (pub.status !== 'verified' || !pub.verified_public_at_utc) {
    return fail('unverified', 'no strong evidence of public availability (self-reported / commit timestamps are insufficient)');
  }
  if (ms(pub.verified_public_at_utc) < ms(f.timestamps.generated_at_utc)) {
    return fail('invalid_timestamps', 'verified public time precedes generation time');
  }
  if (ms(pub.verified_public_at_utc) >= ms(ref.reference_time_utc)) {
    return fail(
      'late',
      ref.basis === 'official_timestamp'
        ? 'verified public time is not before the official results publication time'
        : 'verified public time is not before DAM gate closure (conservative lower bound for results publication)',
    );
  }
  return { ...base, status: 'eligible', eligible: true, reasons: [] };
}

/**
 * Operational selection policy "first_eligible_operational": for each delivery date choose the
 * eligible operational forecast with the EARLIEST verified public time (ties → lowest revision).
 * The policy is fixed in advance and never looks at forecast accuracy.
 */
export function selectForecast(results: { meta: ForecastMeta; elig: EligibilityResult }[]): ForecastMeta | null {
  const eligible = results.filter((r) => r.elig.eligible);
  if (eligible.length === 0) return null;
  eligible.sort(
    (a, b) => ms(a.elig.verified_public_at_utc!) - ms(b.elig.verified_public_at_utc!) || a.meta.revision - b.meta.revision,
  );
  return eligible[0].meta;
}

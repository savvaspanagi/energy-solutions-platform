/**
 * Types of the PREPARED public datasets under /data/cyprus-dam/v1/ consumed by dashboards.
 * Produced by scripts/prepare-data.ts from validated source artifacts.
 */
import type { DataMode } from '../../config/market';

export interface Manifest {
  schema_version: string;
  data_mode: DataMode;
  generated_at_utc: string;
  build: { source_dir: string; demo_generated_for: string | null };
  counts: { forecasts: number; actual_days: number; ledger_events: number; offline_experiments: number };
  files: Record<string, string>;
}

export interface ForecastIndexEntry {
  forecast_id: string;
  revision: number;
  delivery_date: string;
  product_id: string;
  product_label: string;
  role: 'operational' | 'experimental';
  model_id: string;
  model_version: string;
  data_cutoff_utc: string;
  generated_at_utc: string;
  values_sha256: string;
  interval_count: number;
  has_intervals: boolean;
  publication_status: 'verified' | 'pending' | 'verification_failed' | 'not_published';
  verified_public_at_utc: string | null;
  live_eligibility: string;
  live_eligibility_reasons: string[];
  selected_for_live: boolean;
  actuals_available: boolean;
  /** Error metrics of this forecast vs actual prices (informational; NOT live performance unless selected+eligible). */
  mae: number | null;
  rmse: number | null;
  mbe: number | null;
  avg_price: number;
  min_price: number;
  max_price: number;
  files: { json: string; csv: string };
  url: string;
}

export interface ForecastIndex {
  schema_version: string;
  data_mode: DataMode;
  generated_at_utc: string;
  forecasts: ForecastIndexEntry[];
}

export type LiveDayStatus = 'evaluated' | 'pending_actuals' | 'unverified' | 'late' | 'missing' | 'failed';

export interface LiveDay {
  delivery_date: string;
  status: LiveDayStatus;
  candidate_count: number;
  selected_forecast_id: string | null;
  model_id: string | null;
  model_version: string | null;
  verified_public_at_utc: string | null;
  reference_time_utc: string;
  reference_basis: 'official_timestamp' | 'gate_closure_lower_bound';
  actuals_first_observed_at_utc: string | null;
  notes: string[];
  /** Present for evaluated days: aligned forecast/actual series. */
  delivery_start_utc?: string[];
  forecast?: (number | null)[];
  actual?: (number | null)[];
}

export interface LiveDataset {
  schema_version: string;
  data_mode: DataMode;
  generated_at_utc: string;
  selection_policy: 'first_eligible_operational';
  tracking_start_date: string | null;
  tracking_end_date: string | null;
  days: LiveDay[];
}

export interface ActualsIndexEntry {
  delivery_date: string;
  status: 'final' | 'provisional';
  first_observed_at_utc: string;
  official_published_at_utc: string | null;
  file: string;
}

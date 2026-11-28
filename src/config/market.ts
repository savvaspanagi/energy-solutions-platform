/**
 * Cyprus day-ahead market (DAM) configuration used by the analytics platform.
 *
 * Values marked `verified: false` are working assumptions taken from the forecasting
 * research plan and MUST be checked against the official TSOC market rules before
 * verified live evaluation is enabled. See docs/evaluation_methodology.md.
 */

export const DATA_SCHEMA_VERSION = '1.0.0';

/** Public URL prefix of prepared datasets (relative to the site base path). */
export const DATA_PUBLIC_PREFIX = 'data/cyprus-dam/v1/';

export type DataMode = 'demo' | 'production';

function envDataMode(): DataMode | undefined {
  const v = typeof process !== 'undefined' ? process.env?.DATA_MODE : undefined;
  return v === 'demo' || v === 'production' ? v : undefined;
}

export const market = {
  id: 'CY-DAM',
  name: 'Cyprus Day-Ahead Market',
  /** Local time zone used for delivery days and presentation. Storage is always UTC. */
  timezone: 'Europe/Nicosia',
  currency: 'EUR',
  priceUnit: 'EUR/MWh',
  /** Market time unit (minutes). 30 min → normally 48 intervals; 46/50 on DST transition days. */
  intervalMinutes: 30,

  /**
   * Data source used for the public build.
   *  - 'demo': deterministic, clearly labelled synthetic data (development phase).
   *  - 'production': genuine artifacts from data/cyprus-dam/ (validated before publication).
   * Overridable with the DATA_MODE environment variable.
   */
  dataMode: (envDataMode() ?? 'demo') as DataMode,

  /**
   * DAM gate closure on D-1 (local time). Used as a conservative LOWER BOUND for the
   * publication time of official DAM results when no official publication timestamp is
   * available (results cannot be published before the auction closes).
   */
  gateClosure: { localTime: '13:00', dayOffset: -1, verified: false },

  /** Thresholds used for regime-specific error analysis (EUR/MWh). Pre-declared, not tuned. */
  regimes: {
    zeroPriceMax: 0.5,
    lowPriceMax: 10,
    highPriceMin: 200,
  },

  /** Rolling windows (days) for live performance. */
  rollingWindows: [7, 30, 90],
} as const;

/** Official and reference sources (links only — no data is redistributed from them yet). */
export const officialSources = [
  {
    name: 'TSOC — MMS reports index',
    org: 'Transmission System Operator Cyprus (TSOC)',
    url: 'https://tsoc.org.cy/competitive-electricity-market/mms-reports/',
    description: 'Index of market management system reports published by TSOC.',
  },
  {
    name: 'TSOC — Day-Ahead Market daily activity reports',
    org: 'Transmission System Operator Cyprus (TSOC)',
    url: 'https://tsoc.org.cy/competitive-electricity-market/mms-reports/day-ahead-market-daily-activity-reports-en/',
    description: 'Official day-ahead market results, including clearing prices and traded quantities.',
  },
  {
    name: 'TSOC — True load, net load and RES injection forecast reports',
    org: 'Transmission System Operator Cyprus (TSOC)',
    url: 'https://tsoc.org.cy/competitive-electricity-market/mms-reports/true-load-net-load-res-injection-forecast-reports-en/',
    description: 'Official demand and renewable generation forecasts.',
  },
  {
    name: 'TSOC — Electricity market rules',
    org: 'Transmission System Operator Cyprus (TSOC)',
    url: 'https://tsoc.org.cy/competitive-electricity-market/electricity-market-rules/',
    description: 'Market rules defining timetables, intervals, price limits and settlement.',
  },
] as const;

/** Statement shown wherever forecasts appear. */
export const disclaimers = {
  independence:
    'This platform is operated independently by SAPEL Energy Solutions. It is not an official service of the Transmission System Operator Cyprus (TSOC), the Cyprus Energy Regulatory Authority (CERA) or any market participant.',
  informational:
    'Forecasts are provided for information and research purposes only. They do not constitute financial, trading or investment advice and do not guarantee market outcomes.',
  demo:
    'The values shown are synthetic and generated for development purposes only. They are NOT genuine market data, forecasts or forecasting performance.',
} as const;

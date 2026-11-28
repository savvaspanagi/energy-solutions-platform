/**
 * Registry of public applications hosted on the platform.
 * The Cyprus Market analytics platform is the first. Adding an application means adding an
 * entry here (+ its pages under src/pages/<slug>/); navigation and the home page pick it up.
 * See docs/architecture.md → "Adding a new application".
 */
export type AppStatus = 'live' | 'beta' | 'demo' | 'planned';

export interface AppSection {
  label: string;
  /** Path relative to the site root, WITHOUT the base path, ending with '/'. */
  href: string;
  description: string;
}

export interface Application {
  id: string;
  title: string;
  shortTitle: string;
  href: string;
  summary: string;
  status: AppStatus;
  sections: AppSection[];
}

export const applications: Application[] = [
  {
    id: 'cyprus-market',
    title: 'Cyprus Electricity Market Analytics',
    shortTitle: 'Cyprus Market',
    href: 'cyprus-market/',
    summary:
      'Day-ahead electricity price forecasts for Cyprus, with transparent offline evaluation, verified live performance tracking and a public forecast archive.',
    status: 'beta',
    sections: [
      {
        label: 'Market Overview',
        href: 'cyprus-market/overview/',
        description: 'Day-ahead market prices, demand and renewable forecasts and other market indicators.',
      },
      {
        label: 'Day-Ahead Price Forecast',
        href: 'cyprus-market/forecast/',
        description: 'The latest publicly available 30-minute day-ahead price forecast.',
      },
      {
        label: 'Offline Model Performance',
        href: 'cyprus-market/offline-performance/',
        description: 'Historical walk-forward backtesting results, strictly separate from live performance.',
      },
      {
        label: 'Live Forecast Performance',
        href: 'cyprus-market/live-performance/',
        description: 'Performance of forecasts verifiably published before official market results.',
      },
      {
        label: 'Forecast Archive',
        href: 'cyprus-market/archive/',
        description: 'Every published forecast with permanent identifiers and downloads.',
      },
      {
        label: 'Methodology & Data Sources',
        href: 'cyprus-market/methodology/',
        description: 'Forecasting problem, data sources, evaluation and publication verification.',
      },
    ],
  },
];

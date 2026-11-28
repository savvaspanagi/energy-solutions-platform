/**
 * Theme-aware, lazily loaded Plotly chart. Plotly (basic bundle: scatter/bar/pie) is only
 * downloaded on pages that render a chart. Colours come from CSS chart-role tokens so that
 * light/dark modes and branding stay consistent.
 */
import { useEffect, useRef, useState } from 'preact/hooks';

export interface ChartColors {
  actual: string;
  live: string;
  offline: string;
  interval: string;
  missing: string;
  grid: string;
  axis: string;
  text: string;
  surface: string;
  series: string[];
}

export function readChartColors(): ChartColors {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  return {
    actual: v('--chart-actual'),
    live: v('--chart-live'),
    offline: v('--chart-offline'),
    interval: v('--chart-interval'),
    missing: v('--chart-missing'),
    grid: v('--chart-grid'),
    axis: v('--chart-axis'),
    text: v('--chart-text'),
    surface: v('--chart-surface'),
    series: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => v(`--series-${i}`)),
  };
}

let plotlyPromise: Promise<any> | null = null;
const loadPlotly = () => (plotlyPromise ??= import('plotly.js-basic-dist-min').then((m) => m.default ?? m));

interface Props {
  traces: (c: ChartColors) => any[];
  layout?: (c: ChartColors) => Record<string, any>;
  height?: number;
  /** Accessible description of what the chart shows. */
  ariaLabel: string;
  /** Base filename for PNG export. */
  filename?: string;
  /** Change this value to force a redraw. */
  revision?: unknown;
}

export default function PlotlyChart({ traces, layout, height = 380, ariaLabel, filename = 'chart', revision }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [themeTick, setThemeTick] = useState(0);

  useEffect(() => {
    const onTheme = () => setThemeTick((t) => t + 1);
    window.addEventListener('themechange', onTheme);
    return () => window.removeEventListener('themechange', onTheme);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadPlotly()
      .then((Plotly) => {
        if (cancelled || !ref.current) return;
        const c = readChartColors();
        const base = {
          height,
          autosize: true,
          margin: { l: 56, r: 16, t: 24, b: 48 },
          paper_bgcolor: 'rgba(0,0,0,0)',
          plot_bgcolor: 'rgba(0,0,0,0)',
          font: { family: getComputedStyle(document.documentElement).getPropertyValue('--font-brand-sans'), color: c.text, size: 12 },
          hovermode: 'x unified',
          hoverlabel: { bgcolor: c.surface, bordercolor: c.grid, font: { color: c.text } },
          legend: { orientation: 'h', yanchor: 'bottom', y: 1.02, xanchor: 'left', x: 0, font: { color: c.text } },
          xaxis: { gridcolor: c.grid, linecolor: c.grid, tickfont: { color: c.axis }, zeroline: false },
          yaxis: { gridcolor: c.grid, linecolor: c.grid, tickfont: { color: c.axis }, zeroline: false, title: { font: { color: c.axis } } },
        };
        const extra = layout ? layout(c) : {};
        const merged = {
          ...base,
          ...extra,
          xaxis: { ...base.xaxis, ...(extra.xaxis ?? {}) },
          yaxis: { ...base.yaxis, ...(extra.yaxis ?? {}) },
        };
        return Plotly.react(ref.current, traces(c), merged, {
          responsive: true,
          displaylogo: false,
          modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
          toImageButtonOptions: { format: 'png', filename, scale: 2 },
        });
      })
      .catch((e) => !cancelled && setError(String(e?.message ?? e)));
    return () => {
      cancelled = true;
    };
  }, [revision, themeTick, height]);

  useEffect(() => {
    const el = ref.current;
    return () => {
      if (el && plotlyPromise) plotlyPromise.then((P) => P.purge(el)).catch(() => {});
    };
  }, []);

  if (error) return <p class="text-sm text-red-600">Chart could not be loaded: {error}</p>;
  return (
    <div role="img" aria-label={ariaLabel} class="w-full" style={{ minHeight: `${height}px` }}>
      <div ref={ref} class="w-full" />
    </div>
  );
}

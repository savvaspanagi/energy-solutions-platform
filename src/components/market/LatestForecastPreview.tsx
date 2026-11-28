/** Compact latest-forecast card for the home page and the Cyprus Market landing page. */
import { useEffect, useState } from 'preact/hooks';
import { fetchData } from '../../lib/market/client';
import type { ForecastIndex } from '../../lib/market/public-types';
import type { ActualsFile, ForecastFile } from '../../lib/market/schemas';
import { localDateTime, longDate, num, todayInMarket } from '../../lib/format';
import { href } from '../../lib/paths';
import { ForecastDayChart } from './forecast-common';
import { DemoBanner, ErrorBox, Loading, StatusPill } from './ui';

export default function LatestForecastPreview() {
  const [state, setState] = useState<{ index: ForecastIndex; f: ForecastFile | null; a: ActualsFile | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const index = await fetchData<ForecastIndex>('forecasts/index.json');
      const latest = index.forecasts.find((f) => f.role === 'operational');
      if (!latest) return setState({ index, f: null, a: null });
      const f = await fetchData<ForecastFile>(latest.files.json);
      let a: ActualsFile | null = null;
      if (latest.actuals_available) {
        const [y, m] = latest.delivery_date.split('-');
        a = await fetchData<ActualsFile>(`actuals/${y}/${m}/${latest.delivery_date}.json`).catch(() => null);
      }
      setState({ index, f, a });
    })().catch((e) => setError(String(e.message ?? e)));
  }, []);

  if (error) return <ErrorBox error={error} />;
  if (!state) return <Loading label="Loading latest forecast…" />;
  if (!state.f)
    return (
      <div class="rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
        No forecast has been published yet. The latest day-ahead forecast will appear here once publication starts.
      </div>
    );
  const e = state.index.forecasts.find((x) => x.forecast_id === state.f!.forecast_id)!;
  const current = e.delivery_date >= todayInMarket();
  return (
    <div class="space-y-4">
      {state.index.data_mode === 'demo' && <DemoBanner compact />}
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="text-xs font-medium text-muted">Delivery day</p>
          <p class="text-lg font-semibold text-fg">{longDate(e.delivery_date)}</p>
        </div>
        <div class="flex gap-1.5">
          <StatusPill status={current ? 'current' : 'stale'} />
          <StatusPill status={e.publication_status} />
        </div>
      </div>
      {!current && <p class="text-sm text-amber-800 dark:text-amber-300">This is the most recent available forecast, not a current one.</p>}
      <dl class="grid grid-cols-3 gap-3 text-center">
        {[
          ['Average', e.avg_price],
          ['Minimum', e.min_price],
          ['Maximum', e.max_price],
        ].map(([k, v]) => (
          <div class="rounded-xl bg-surface-2 p-3">
            <dt class="text-xs text-muted">{k}</dt>
            <dd class="text-lg font-semibold tabular-nums text-fg">{num(v as number, 1)}</dd>
          </div>
        ))}
      </dl>
      <ForecastDayChart forecast={state.f} actual={state.a} height={260} />
      <p class="text-xs text-muted">
        EUR/MWh · Model {e.model_id} v{e.model_version} · generated {localDateTime(e.generated_at_utc)}
      </p>
      <a class="link text-sm" href={href('cyprus-market/forecast/')}>
        Open the forecast dashboard →
      </a>
    </div>
  );
}

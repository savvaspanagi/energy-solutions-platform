import { useEffect, useMemo, useState } from 'preact/hooks';
import { fetchData, downloadText } from '../../lib/market/client';
import type { MarketTimeseriesFile } from '../../lib/market/schemas';
import { addDaysIso, localDateOf, localNaive, num, shortDate } from '../../lib/format';
import { toCsv } from '../../lib/market/csv';
import PlotlyChart from '../charts/PlotlyChart';
import { Btn, DateInput, DemoBanner, EmptyState, ErrorBox, Loading, Panel, StatTile } from './ui';

type Range = '7' | '30' | '90' | 'all' | 'custom';

export default function OverviewDashboard() {
  const [ts, setTs] = useState<MarketTimeseriesFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<Range>('30');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  useEffect(() => {
    fetchData<MarketTimeseriesFile>('market/timeseries.json').then(setTs).catch((e) => setError(String(e.message ?? e)));
  }, []);

  const localDates = useMemo(() => ts?.delivery_start_utc.map(localDateOf) ?? [], [ts]);
  const minDate = localDates[0] ?? '';
  const maxDate = localDates.at(-1) ?? '';

  useEffect(() => {
    if (!maxDate) return;
    if (range === 'custom') return;
    setTo(maxDate);
    setFrom(range === 'all' ? minDate : addDaysIso(maxDate, -(Number(range) - 1)) < minDate ? minDate : addDaysIso(maxDate, -(Number(range) - 1)));
  }, [range, maxDate]);

  const view = useMemo(() => {
    if (!ts || !from || !to) return null;
    const idx: number[] = [];
    localDates.forEach((d, i) => d >= from && d <= to && idx.push(i));
    const x = idx.map((i) => localNaive(ts.delivery_start_utc[i]));
    const get = (k: string) => (ts.values[k] ? idx.map((i) => ts.values[k][i]) : null);
    const price = get('dam_price');
    // daily stats
    const days = new Map<string, number[]>();
    idx.forEach((i, j) => {
      const p = price?.[j];
      if (p == null) return;
      const d = localDates[i];
      (days.get(d) ?? days.set(d, []).get(d)!).push(p);
    });
    const daily = [...days.entries()].map(([d, v]) => ({
      date: d,
      avg: v.reduce((a, b) => a + b, 0) / v.length,
      min: Math.min(...v),
      max: Math.max(...v),
      zeros: v.filter((p) => p <= 0.5).length,
      n: v.length,
    }));
    return { idx, x, price, demand: get('demand_forecast'), res: get('res_forecast'), volume: get('dam_traded_volume'), daily };
  }, [ts, from, to]);

  if (error) return <ErrorBox error={error} />;
  if (!ts) return <Loading />;
  if (ts.delivery_start_utc.length === 0)
    return (
      <EmptyState title="Market data integration pending">
        Official TSOC market data has not been connected yet. Indicators will appear here once ingestion and redistribution permissions are confirmed.
      </EmptyState>
    );
  const demo = ts.data_mode === 'demo' || ts.indicators.some((i) => i.status === 'demo');
  const allPrices = (view?.price ?? []).filter((p): p is number => p != null);
  const avg = allPrices.length ? allPrices.reduce((a, b) => a + b, 0) / allPrices.length : null;

  const exportCsv = () => {
    if (!view) return;
    const keys = Object.keys(ts.values);
    downloadText(
      `cy-market-indicators_${from}_${to}.csv`,
      toCsv(['delivery_start_utc', 'local_start', ...keys, 'data_mode'], view.idx.map((i, j) => [ts.delivery_start_utc[i], view.x[j], ...keys.map((k) => ts.values[k][i]), ts.data_mode])),
    );
  };

  return (
    <div class="space-y-6">
      {demo && <DemoBanner />}
      <div class="card flex flex-wrap items-end gap-4">
        <div>
          <span class="label">Period</span>
          <div class="flex flex-wrap gap-1" role="group" aria-label="Select period">
            {(['7', '30', '90', 'all'] as Range[]).map((r) => (
              <button type="button" aria-pressed={range === r} onClick={() => setRange(r)} class={`badge px-3 py-1.5 ${range === r ? 'border-brand bg-brand/10 text-brand' : 'border-line text-muted'}`}>
                {r === 'all' ? 'All' : `${r} days`}
              </button>
            ))}
          </div>
        </div>
        <div class="w-40">
          <DateInput id="ov-from" label="From" value={from} min={minDate} max={to} onChange={(v) => (setRange('custom'), setFrom(v))} />
        </div>
        <div class="w-40">
          <DateInput id="ov-to" label="To" value={to} min={from} max={maxDate} onChange={(v) => (setRange('custom'), setTo(v))} />
        </div>
        <div class="ml-auto">
          <Btn onClick={exportCsv}>Download selection (CSV)</Btn>
        </div>
      </div>

      {view && (
        <>
          <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatTile label="Average DAM price" value={num(avg)} unit="EUR/MWh" hint={`${shortDate(from)} – ${shortDate(to)}`} />
            <StatTile label="Minimum price" value={num(allPrices.length ? Math.min(...allPrices) : null)} unit="EUR/MWh" />
            <StatTile label="Maximum price" value={num(allPrices.length ? Math.max(...allPrices) : null)} unit="EUR/MWh" />
            <StatTile label="Zero-price intervals" value={String(allPrices.filter((p) => p <= 0.5).length)} hint={`of ${allPrices.length} intervals`} />
          </div>

          <Panel title="Day-ahead market clearing prices" description="30-minute DAM clearing prices. Drag to zoom; double-click to reset.">
            <PlotlyChart
              ariaLabel="Line chart of day-ahead market clearing prices in EUR/MWh"
              filename={`cy-dam-prices_${from}_${to}`}
              revision={`${from}-${to}`}
              traces={(c) => [{ x: view.x, y: view.price, type: 'scatter', mode: 'lines', line: { color: c.actual, width: 1.5 }, name: 'DAM price', hovertemplate: '%{x}<br>%{y:.2f} EUR/MWh<extra></extra>' }]}
              layout={() => ({ showlegend: false, yaxis: { title: { text: 'EUR/MWh' } }, xaxis: { type: 'date' } })}
            />
          </Panel>

          <div class="grid gap-6 xl:grid-cols-2">
            <Panel title="Demand and renewable generation forecasts" description="Forecast system demand and renewable injection (MW).">
              <PlotlyChart
                ariaLabel="Line chart of demand forecast and renewable generation forecast in MW"
                filename={`cy-demand-res_${from}_${to}`}
                revision={`${from}-${to}`}
                height={320}
                traces={(c) => [
                  { x: view.x, y: view.demand, type: 'scatter', mode: 'lines', line: { color: c.series[0], width: 1.5 }, name: 'Demand forecast' },
                  { x: view.x, y: view.res, type: 'scatter', mode: 'lines', line: { color: c.series[2], width: 1.5 }, name: 'RES forecast' },
                ]}
                layout={() => ({ yaxis: { title: { text: 'MW' } }, xaxis: { type: 'date' } })}
              />
            </Panel>
            <Panel title="Day-ahead traded quantities" description="Cleared DAM energy per 30-minute interval (MWh).">
              <PlotlyChart
                ariaLabel="Chart of day-ahead traded quantities in MWh"
                filename={`cy-dam-volume_${from}_${to}`}
                revision={`${from}-${to}`}
                height={320}
                traces={(c) => [{ x: view.x, y: view.volume, type: 'scatter', mode: 'lines', fill: 'tozeroy', line: { color: c.series[0], width: 1 }, fillcolor: c.interval, name: 'Traded quantity' }]}
                layout={() => ({ showlegend: false, yaxis: { title: { text: 'MWh' }, rangemode: 'tozero' }, xaxis: { type: 'date' } })}
              />
            </Panel>
          </div>

          <Panel title="Daily price statistics" description="Historical daily average, minimum and maximum DAM prices for the selected period.">
            <PlotlyChart
              ariaLabel="Daily average, minimum and maximum prices"
              filename={`cy-dam-daily_${from}_${to}`}
              revision={`${from}-${to}`}
              height={300}
              traces={(c) => [
                { x: view.daily.map((d) => d.date), y: view.daily.map((d) => d.max), type: 'scatter', mode: 'lines', line: { width: 0 }, showlegend: false, hoverinfo: 'skip' },
                { x: view.daily.map((d) => d.date), y: view.daily.map((d) => d.min), type: 'scatter', mode: 'lines', fill: 'tonexty', fillcolor: c.interval, line: { width: 0 }, name: 'Daily min–max range' },
                { x: view.daily.map((d) => d.date), y: view.daily.map((d) => d.avg), type: 'scatter', mode: 'lines+markers', marker: { size: 5 }, line: { color: c.actual, width: 2 }, name: 'Daily average' },
              ]}
              layout={() => ({ yaxis: { title: { text: 'EUR/MWh' } }, xaxis: { type: 'date' } })}
            />
            <details class="mt-4">
              <summary class="cursor-pointer text-sm font-medium text-brand">Show table</summary>
              <div class="table-wrap mt-3 max-h-80 overflow-y-auto">
                <table class="data-table">
                  <thead>
                    <tr><th>Date</th><th class="text-right">Average</th><th class="text-right">Min</th><th class="text-right">Max</th><th class="text-right">Zero-price intervals</th><th class="text-right">Intervals</th></tr>
                  </thead>
                  <tbody>
                    {[...view.daily].reverse().map((d) => (
                      <tr><td>{d.date}</td><td class="text-right">{num(d.avg)}</td><td class="text-right">{num(d.min)}</td><td class="text-right">{num(d.max)}</td><td class="text-right">{d.zeros}</td><td class="text-right">{d.n}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </Panel>
        </>
      )}

      <Panel title="Indicators and data sources" description="Status of each market indicator. The primary official data source is the Transmission System Operator Cyprus (TSOC).">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Indicator</th><th>Unit</th><th>Status</th><th>Source</th></tr></thead>
            <tbody>
              {ts.indicators.map((i) => (
                <tr>
                  <td class="whitespace-normal"><span class="font-medium text-fg">{i.label}</span><br /><span class="text-xs text-muted">{i.description}</span></td>
                  <td>{i.unit}</td>
                  <td><span class={`badge ${i.status === 'available' ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300' : i.status === 'demo' ? 'border-amber-500/50 text-amber-800 dark:text-amber-300' : 'border-line text-muted'}`}>{i.status === 'demo' ? 'Demo data' : i.status === 'planned' ? 'Planned' : 'Available'}</span></td>
                  <td class="whitespace-normal text-xs">{i.source_url ? <a class="link" href={i.source_url} rel="noopener" target="_blank">{i.source}</a> : i.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

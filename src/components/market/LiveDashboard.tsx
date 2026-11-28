import { useEffect, useMemo, useState } from 'preact/hooks';
import { fetchData, downloadText } from '../../lib/market/client';
import type { LiveDataset, LiveDay } from '../../lib/market/public-types';
import type { ModelRegistryFile } from '../../lib/market/schemas';
import { computeMetrics, cumulativeMetrics, metricsByGroup, rollingMetrics, type DailyErrors } from '../../lib/market/metrics';
import { market } from '../../config/market';
import { localDateTime, localTime, num, pct, shortDate } from '../../lib/format';
import { href } from '../../lib/paths';
import { toCsv } from '../../lib/market/csv';
import PlotlyChart from '../charts/PlotlyChart';
import { Btn, DateInput, DemoBanner, EmptyState, ErrorBox, Loading, Panel, Select, StatTile, StatusPill, modelColour } from './ui';

export default function LiveDashboard() {
  const [ds, setDs] = useState<LiveDataset | null>(null);
  const [registry, setRegistry] = useState<ModelRegistryFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [version, setVersion] = useState('all');
  const [day, setDay] = useState('');

  useEffect(() => {
    Promise.all([fetchData<LiveDataset>('evaluation/live/dataset.json'), fetchData<ModelRegistryFile>('models/registry.json')])
      .then(([d, r]) => {
        setDs(d);
        setRegistry(r);
        setFrom(d.days[0]?.delivery_date ?? '');
        setTo(d.days.at(-1)?.delivery_date ?? '');
        setDay([...d.days].reverse().find((x) => x.status === 'evaluated')?.delivery_date ?? '');
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  const versions = useMemo(() => [...new Set((ds?.days ?? []).filter((d) => d.model_id).map((d) => `${d.model_id}@${d.model_version}`))].sort(), [ds]);

  const a = useMemo(() => {
    if (!ds) return null;
    const days = ds.days.filter((d) => d.delivery_date >= from && d.delivery_date <= to);
    const decided = days.filter((d) => d.status !== 'pending_actuals');
    const evaluatedAll = days.filter((d) => d.status === 'evaluated');
    const evaluated = evaluatedAll.filter((d) => version === 'all' || `${d.model_id}@${d.model_version}` === version);
    const daily: DailyErrors[] = evaluated.map((d) => ({ date: d.delivery_date, forecast: d.forecast!, actual: d.actual! }));
    const f = daily.flatMap((d) => d.forecast);
    const act = daily.flatMap((d) => d.actual);
    const overall = computeMetrics(f, act);
    const slots = evaluated.flatMap((d) => d.delivery_start_utc!.map((s) => localTime(s)));
    const dayMae = new Map(evaluated.map((d) => [d.delivery_date, computeMetrics(d.forecast!, d.actual!).mae]));
    return {
      days,
      decided,
      evaluated,
      daily,
      overall,
      slots,
      f,
      act,
      dayMae,
      published: decided.filter((d) => d.candidate_count > 0).length,
      missing: days.filter((d) => d.status === 'missing' || d.status === 'failed').length,
      unverified: days.filter((d) => d.status === 'unverified' || d.status === 'late').length,
      pending: days.filter((d) => d.status === 'pending_actuals').length,
      rolling: Object.fromEntries(market.rollingWindows.map((w) => [w, rollingMetrics(daily, w)])) as Record<number, ReturnType<typeof rollingMetrics>>,
      cumulative: cumulativeMetrics(daily),
      byVersion: [...new Set(evaluatedAll.map((d) => `${d.model_id}@${d.model_version}`))].map((k) => {
        const ds2 = evaluatedAll.filter((d) => `${d.model_id}@${d.model_version}` === k);
        return { key: k, days: ds2.length, m: computeMetrics(ds2.flatMap((d) => d.forecast!), ds2.flatMap((d) => d.actual!)) };
      }),
    };
  }, [ds, from, to, version]);

  if (error) return <ErrorBox error={error} />;
  if (!ds || !registry || !a) return <Loading />;

  const demo = ds.data_mode === 'demo';
  const hasGenuine = !demo && ds.days.some((d) => d.status === 'evaluated');

  if (!hasGenuine && !preview) {
    return (
      <div class="space-y-6">
        <EmptyState title="Live performance tracking has not started yet">
          <p>
            No genuine operational forecasts have yet been verifiably published before the official day-ahead market results. Live performance metrics will appear here only after real forecasts satisfy the{' '}
            <a class="link" href={href('cyprus-market/methodology/#publication-verification')}>publication verification</a> rules. No retrospective or backtested predictions are ever shown on this page.
          </p>
          {demo && (
            <button type="button" class="btn-secondary mt-5" onClick={() => setPreview(true)}>
              Preview the dashboard layout with demonstration data
            </button>
          )}
        </EmptyState>
        {!demo && ds.days.length > 0 && <HistoryTable days={ds.days} dayMae={new Map()} />}
      </div>
    );
  }

  const evalDays = a.evaluated.map((d) => d.delivery_date);
  const selectedDay = a.evaluated.find((d) => d.delivery_date === day) ?? a.evaluated.at(-1);

  return (
    <div class="space-y-6">
      {demo && (
        <div class="sticky top-16 z-30 rounded-xl border-2 border-amber-500 bg-amber-100 px-4 py-3 text-sm font-medium text-amber-950 shadow dark:bg-amber-950 dark:text-amber-100">
          PREVIEW WITH DEMONSTRATION DATA — these are synthetic results and NOT genuine live forecasting performance.{' '}
          <button type="button" class="underline" onClick={() => setPreview(false)}>Exit preview</button>
        </div>
      )}
      {demo && <DemoBanner />}

      <div class="card grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DateInput id="live-from" label="From" value={from} min={ds.days[0]?.delivery_date} max={to} onChange={setFrom} />
        <DateInput id="live-to" label="To" value={to} min={from} max={ds.days.at(-1)?.delivery_date} onChange={setTo} />
        <Select id="live-ver" label="Model version" value={version} onChange={setVersion} options={[{ value: 'all', label: 'All versions' }, ...versions.map((v) => ({ value: v, label: v.replace('@', ' v') }))]} />
        <div class="text-xs text-muted sm:col-span-2 lg:col-span-1 lg:self-end">
          Selection policy: <strong class="text-fg">first eligible operational forecast</strong> per delivery date (fixed in advance; never the best revision).
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Tracked delivery days" value={String(a.days.length)} hint={`${shortDate(from)} – ${shortDate(to)}`} />
        <StatTile label="Evaluated days" value={String(a.evaluated.length)} hint={version === 'all' ? 'verified & on time, results available' : `model ${version}`} />
        <StatTile label="Missing or failed days" value={String(a.missing)} hint={`${a.unverified} unverified/late · ${a.pending} awaiting results`} />
        <StatTile label="Publication success rate" value={pct(a.decided.length ? a.published / a.decided.length : null)} hint="days with a published forecast" />
        <StatTile label="Verified forecast coverage" value={pct(a.decided.length ? a.days.filter((d) => d.status === 'evaluated').length / a.decided.length : null)} hint="evaluated ÷ days with results" />
        <StatTile label="Live MAE" value={num(a.overall.mae)} unit="EUR/MWh" />
        <StatTile label="Live RMSE" value={num(a.overall.rmse)} unit="EUR/MWh" />
        <StatTile label="Live mean bias / R²" value={`${num(a.overall.mbe)} / ${num(a.overall.r2, 2)}`} hint="bias in EUR/MWh (forecast − actual)" />
      </div>

      <Panel title="Rolling and cumulative performance" description="Rolling MAE over calendar windows ending on each evaluated day, and cumulative MAE since the start of the selected period.">
        <PlotlyChart
          ariaLabel="Rolling 7, 30 and 90 day and cumulative live MAE"
          filename="live-rolling-mae"
          revision={`${from}-${to}-${version}`}
          height={320}
          traces={(c) => [
            ...market.rollingWindows.map((w, i) => ({ x: a.rolling[w].map((r) => r.date), y: a.rolling[w].map((r) => r.metrics.mae), type: 'scatter', mode: 'lines', line: { color: c.series[i], width: 2 }, name: `Rolling ${w}-day MAE` })),
            { x: a.cumulative.map((r) => r.date), y: a.cumulative.map((r) => r.metrics.mae), type: 'scatter', mode: 'lines', line: { color: c.actual, width: 2, dash: 'dot' }, name: 'Cumulative MAE' },
          ]}
          layout={() => ({ yaxis: { title: { text: 'MAE (EUR/MWh)' }, rangemode: 'tozero' }, xaxis: { type: 'date' } })}
        />
      </Panel>

      <Panel title="Daily forecast errors" description="Daily MAE of the selected published forecast. Days without an evaluable forecast are shown as grey markers — they are never silently dropped.">
        <PlotlyChart
          ariaLabel="Daily live MAE with markers for missing, failed, unverified and late days"
          filename="live-daily-mae"
          revision={`${from}-${to}-${version}`}
          height={300}
          traces={(c) => {
            const not = a.days.filter((d) => d.status !== 'evaluated' && d.status !== 'pending_actuals');
            return [
              { x: a.evaluated.map((d) => d.delivery_date), y: a.evaluated.map((d) => a.dayMae.get(d.delivery_date)), type: 'bar', marker: { color: c.live }, name: 'Daily MAE (evaluated)' },
              { x: not.map((d) => d.delivery_date), y: not.map(() => 0), type: 'scatter', mode: 'markers', marker: { symbol: 'x', size: 10, color: c.missing }, name: 'Not evaluated (missing / failed / unverified / late)', text: not.map((d) => d.status), hovertemplate: '%{x}: %{text}<extra></extra>' },
            ];
          }}
          layout={() => ({ hovermode: 'closest', bargap: 0.2, yaxis: { title: { text: 'MAE (EUR/MWh)' }, rangemode: 'tozero' }, xaxis: { type: 'date' } })}
        />
      </Panel>

      <Panel
        title="Actual vs published forecast"
        description="The forecast exactly as published (immutable) and the official result."
        actions={<div class="w-48"><Select id="live-day" label="Delivery day" value={selectedDay?.delivery_date ?? ''} onChange={setDay} options={[...evalDays].reverse().map((d) => ({ value: d, label: d }))} /></div>}
      >
        {selectedDay ? (
          <>
            <PlotlyChart
              ariaLabel={`Published forecast and actual prices for ${selectedDay.delivery_date}`}
              filename={`live-${selectedDay.delivery_date}`}
              revision={selectedDay.delivery_date}
              height={320}
              traces={(c) => {
                const x = selectedDay.delivery_start_utc!.map((_, i) => i + 1);
                const t = selectedDay.delivery_start_utc!.map((s) => localTime(s));
                return [
                  { x, y: selectedDay.forecast, text: t, type: 'scatter', mode: 'lines', line: { color: c.live, width: 2, shape: 'hv' }, name: 'Published forecast', hovertemplate: '%{text}: %{y:.2f}<extra></extra>' },
                  { x, y: selectedDay.actual, type: 'scatter', mode: 'lines', line: { color: c.actual, width: 2, shape: 'hv' }, name: 'Actual DAM price', hovertemplate: 'Actual: %{y:.2f}<extra></extra>' },
                ];
              }}
              layout={() => {
                const n = selectedDay.delivery_start_utc!.length;
                const step = Math.round(n / 12);
                const tv = Array.from({ length: n }, (_, i) => i + 1).filter((_, i) => i % step === 0);
                return { xaxis: { tickvals: tv, ticktext: tv.map((v) => localTime(selectedDay.delivery_start_utc![v - 1])), title: { text: 'Local time' } }, yaxis: { title: { text: 'EUR/MWh' } } };
              }}
            />
            <p class="mt-2 text-xs text-muted">
              Forecast <a class="link font-mono" href={href(`cyprus-market/archive/${selectedDay.selected_forecast_id}/`)}>{selectedDay.selected_forecast_id}</a> · verified public {localDateTime(selectedDay.verified_public_at_utc)} · reference {localDateTime(selectedDay.reference_time_utc)} ({selectedDay.reference_basis === 'official_timestamp' ? 'official results publication' : 'DAM gate closure, conservative lower bound'})
            </p>
          </>
        ) : (
          <p class="text-sm text-muted">No evaluated day in the selected period.</p>
        )}
      </Panel>

      <div class="grid gap-6 xl:grid-cols-2">
        <Panel title="Performance by model version" description="Historical performance is preserved when models are retrained or replaced.">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Model version</th><th class="text-right">Days</th><th class="text-right">MAE</th><th class="text-right">RMSE</th><th class="text-right">Bias</th><th class="text-right">R²</th></tr></thead>
              <tbody>
                {a.byVersion.map((v) => (
                  <tr><td>{v.key.replace('@', ' v')}</td><td class="text-right">{v.days}</td><td class="text-right">{num(v.m.mae)}</td><td class="text-right">{num(v.m.rmse)}</td><td class="text-right">{num(v.m.mbe)}</td><td class="text-right">{num(v.m.r2, 2)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Performance by time of day">
          {(() => {
            const g = metricsByGroup(a.slots, a.f, a.act);
            const order = [...g.keys()].map(String).sort();
            return (
              <PlotlyChart
                ariaLabel="Live MAE by local time of day"
                filename="live-mae-time-of-day"
                revision={`${from}-${to}-${version}`}
                height={280}
                traces={(c) => [{ x: order, y: order.map((s) => g.get(s)?.mae ?? null), type: 'scatter', mode: 'lines+markers', marker: { size: 5 }, line: { color: modelColour(['live'], 'live', [c.live]), width: 2 }, name: 'MAE' }]}
                layout={() => ({ showlegend: false, xaxis: { type: 'category', nticks: 12, title: { text: 'Local time' } }, yaxis: { title: { text: 'MAE (EUR/MWh)' }, rangemode: 'tozero' } })}
              />
            );
          })()}
        </Panel>
      </div>

      <HistoryTable days={a.days} dayMae={a.dayMae} />
    </div>
  );
}

function HistoryTable({ days, dayMae }: { days: LiveDay[]; dayMae: Map<string, number | null> }) {
  return (
    <Panel
      title="Publication history and verification status"
      description="Every tracked delivery day, including missing, failed, unverified and late days."
      actions={
        <Btn
          onClick={() =>
            downloadText(
              'live-publication-history.csv',
              toCsv(
                ['delivery_date', 'status', 'selected_forecast_id', 'model_id', 'model_version', 'verified_public_at_utc', 'reference_time_utc', 'reference_basis', 'candidates', 'daily_mae', 'notes'],
                days.map((d) => [d.delivery_date, d.status, d.selected_forecast_id, d.model_id, d.model_version, d.verified_public_at_utc, d.reference_time_utc, d.reference_basis, d.candidate_count, dayMae.get(d.delivery_date) ?? null, d.notes.join('; ')]),
              ),
            )
          }
        >
          History (CSV)
        </Btn>
      }
    >
      <div class="table-wrap max-h-[30rem] overflow-y-auto">
        <table class="data-table">
          <thead><tr><th>Delivery day</th><th>Status</th><th>Selected forecast</th><th>Model</th><th>Verified public</th><th>Must precede</th><th class="text-right">Day MAE</th><th>Notes</th></tr></thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr>
                <td class="whitespace-nowrap">{d.delivery_date}</td>
                <td><StatusPill status={d.status} /></td>
                <td>{d.selected_forecast_id ? <a class="link font-mono text-xs" href={href(`cyprus-market/archive/${d.selected_forecast_id}/`)}>{d.selected_forecast_id}</a> : '—'}</td>
                <td class="whitespace-nowrap">{d.model_id ? `${d.model_id} v${d.model_version}` : '—'}</td>
                <td class="whitespace-nowrap text-xs">{localDateTime(d.verified_public_at_utc)}</td>
                <td class="whitespace-nowrap text-xs" title={d.reference_basis}>{localDateTime(d.reference_time_utc)}{d.reference_basis === 'gate_closure_lower_bound' ? ' ¹' : ''}</td>
                <td class="text-right">{num(dayMae.get(d.delivery_date) ?? null)}</td>
                <td class="min-w-64 whitespace-normal text-xs text-muted">{d.notes.join('; ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="mt-2 text-xs text-muted">¹ No documented official publication time: DAM gate closure is used as a conservative lower bound for the publication of results.</p>
    </Panel>
  );
}

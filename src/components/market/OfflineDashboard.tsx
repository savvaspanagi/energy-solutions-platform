import { useEffect, useMemo, useState } from 'preact/hooks';
import { fetchData, downloadText } from '../../lib/market/client';
import type { ModelRegistryFile, OfflineIndexFile, OfflinePredictionsFile } from '../../lib/market/schemas';
import { commonIndices, computeMetrics, histogram, maeSkill, metricsByGroup, pick, seasonOfMonth, type Metrics } from '../../lib/market/metrics';
import { market } from '../../config/market';
import { addDaysIso, localNaive, localTime, num, pct, shortDate } from '../../lib/format';
import { toCsv } from '../../lib/market/csv';
import PlotlyChart from '../charts/PlotlyChart';
import { Btn, DateInput, DemoBanner, EmptyState, ErrorBox, Loading, Panel, Select, modelColour } from './ui';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function OfflineDashboard() {
  const [index, setIndex] = useState<OfflineIndexFile | null>(null);
  const [registry, setRegistry] = useState<ModelRegistryFile | null>(null);
  const [expId, setExpId] = useState('');
  const [preds, setPreds] = useState<OfflinePredictionsFile | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [chartEnd, setChartEnd] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchData<OfflineIndexFile>('evaluation/offline/index.json'), fetchData<ModelRegistryFile>('models/registry.json')])
      .then(([i, r]) => {
        setIndex(i);
        setRegistry(r);
        setExpId(i.experiments[0]?.experiment_id ?? '');
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  const exp = index?.experiments.find((e) => e.experiment_id === expId);
  const allKeys = useMemo(() => {
    if (!exp) return [];
    const b = `${exp.baseline.model_id}@${exp.baseline.model_version}`;
    const ks = exp.models.map((m) => `${m.model_id}@${m.model_version}`);
    return ks.includes(b) ? ks : [b, ...ks];
  }, [exp]);
  const baselineKey = exp ? `${exp.baseline.model_id}@${exp.baseline.model_version}` : '';

  useEffect(() => {
    if (!exp) return;
    setPreds(null);
    fetchData<OfflinePredictionsFile>(exp.predictions_file)
      .then((p) => {
        setPreds(p);
        setSelected(allKeys);
        setFrom(exp.test_period.start);
        setTo(exp.test_period.end);
        setChartEnd(exp.test_period.end);
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, [expId]);

  const analysis = useMemo(() => {
    if (!preds || !exp || !selected.length) return null;
    const keys = allKeys.filter((k) => selected.includes(k) || k === baselineKey);
    const inRange: number[] = [];
    preds.delivery_date.forEach((d, i) => d >= from && d <= to && inRange.push(i));
    const actualR = pick(preds.actual, inRange);
    const seriesR = keys.map((k) => pick(preds.predictions[k], inRange));
    // fair comparison: intervals where actual and EVERY compared model (incl. baseline) are present
    const common = commonIndices(actualR, ...seriesR);
    const idx = common.map((j) => inRange[j]);
    const actual = pick(preds.actual, idx);
    const dates = pick(preds.delivery_date, idx);
    const starts = pick(preds.delivery_start_utc, idx);
    const per: Record<string, { m: Metrics; pred: (number | null)[] }> = {};
    for (const k of keys) {
      const pred = pick(preds.predictions[k], idx);
      per[k] = { m: computeMetrics(pred, actual), pred };
    }
    const baseMae = per[baselineKey]?.m.mae ?? null;
    const ranking = keys
      .filter((k) => selected.includes(k))
      .map((k) => ({ key: k, ...per[k].m, skill: k === baselineKey ? null : maeSkill(per[k].m.mae, baseMae) }))
      .sort((a, b) => (a.mae ?? Infinity) - (b.mae ?? Infinity));
    const months = dates.map((d) => d.slice(0, 7));
    const seasons = dates.map((d) => seasonOfMonth(Number(d.slice(5, 7))));
    const slots = starts.map((s) => localTime(s));
    const zeroIdx = actual.map((a, i) => (a != null && a <= market.regimes.zeroPriceMax ? i : -1)).filter((i) => i >= 0);
    const highIdx = actual.map((a, i) => (a != null && a >= market.regimes.highPriceMin ? i : -1)).filter((i) => i >= 0);
    return { keys, idx, actual, dates, starts, per, ranking, months, seasons, slots, zeroIdx, highIdx, nDays: new Set(dates).size, nDropped: inRange.length - idx.length };
  }, [preds, exp, selected, from, to]);

  if (error) return <ErrorBox error={error} />;
  if (!index || !registry) return <Loading />;
  if (index.experiments.length === 0)
    return (
      <EmptyState title="No offline evaluation results have been published yet">
        Backtesting results will appear here once the forecasting engine exports walk-forward evaluation results using the documented data contract.
      </EmptyState>
    );
  const demo = index.data_mode === 'demo';
  const label = (k: string) => {
    const [id, v] = k.split('@');
    const m = registry.models.find((x) => x.model_id === id);
    return `${m?.name ?? id} v${v}${k === baselineKey ? ' (baseline)' : ''}`;
  };
  const colour = (c: { series: string[] }, k: string) => modelColour(allKeys, k, c.series);

  return (
    <div class="space-y-6">
      {demo && <DemoBanner />}
      <div class="rounded-xl border border-line bg-surface-2 p-4 text-sm text-muted">
        <strong class="text-fg">Offline backtesting only.</strong> These are historical, retrospective (walk-forward) evaluation results. They are kept strictly separate from{' '}
        <a class="link" href="../live-performance/">live forecast performance</a>, which only uses forecasts verifiably published before market results.
      </div>

      <div class="card grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div class="md:col-span-2">
          <Select id="off-exp" label="Evaluation experiment" value={expId} onChange={setExpId} options={index.experiments.map((e) => ({ value: e.experiment_id, label: e.title }))} />
        </div>
        <DateInput id="off-from" label="From (delivery date)" value={from} min={exp?.test_period.start} max={to} onChange={setFrom} />
        <DateInput id="off-to" label="To (delivery date)" value={to} min={from} max={exp?.test_period.end} onChange={setTo} />
        <fieldset class="md:col-span-2 lg:col-span-4">
          <legend class="label">Models and versions</legend>
          <div class="flex flex-wrap gap-2">
            {allKeys.map((k) => (
              <label class="badge cursor-pointer border-line px-3 py-1.5 text-fg">
                <input
                  type="checkbox"
                  class="mr-1"
                  checked={selected.includes(k)}
                  disabled={k === baselineKey}
                  onChange={(e) => setSelected((s) => ((e.target as HTMLInputElement).checked ? [...s, k] : s.filter((x) => x !== k)))}
                />
                {label(k)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {exp && (
        <Panel title="Experiment design" description={exp.description}>
          <dl class="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            <div><dt class="text-muted">Method</dt><dd class="text-fg">{exp.method.replace('_', '-')} · {exp.retraining}</dd></div>
            <div><dt class="text-muted">Information cutoff</dt><dd class="text-fg">D{exp.information_cutoff.day_offset} {exp.information_cutoff.issue_time_local} (Europe/Nicosia) — {exp.information_cutoff.description}</dd></div>
            <div><dt class="text-muted">Training period</dt><dd class="text-fg">{shortDate(exp.train_period.start)} – {shortDate(exp.train_period.end)}</dd></div>
            <div><dt class="text-muted">Test period</dt><dd class="text-fg">{shortDate(exp.test_period.start)} – {shortDate(exp.test_period.end)}</dd></div>
            <div class="sm:col-span-2"><dt class="text-muted">Data availability assumptions</dt><dd><ul class="list-disc pl-5 text-fg">{exp.data_availability_assumptions.map((a) => <li>{a}</li>)}</ul></dd></div>
          </dl>
        </Panel>
      )}

      {!analysis ? (
        <Loading label="Loading predictions…" />
      ) : (
        <>
          <Panel
            title="Model comparison and ranking"
            description={`Metrics computed on the common set of ${analysis.idx.length.toLocaleString()} intervals (${analysis.nDays} delivery days) where every selected model and the baseline have predictions; ${analysis.nDropped} intervals excluded. Ranked by MAE. Skill = 1 − MAE / MAE(baseline).`}
            actions={
              <Btn
                onClick={() =>
                  downloadText(
                    `${expId}_metrics_${from}_${to}.csv`,
                    toCsv(['rank', 'model', 'n_intervals', 'mae', 'rmse', 'mbe', 'r2', 'medae', 'mae_skill_vs_baseline', 'data_mode'], analysis.ranking.map((r, i) => [i + 1, r.key, r.n, r.mae, r.rmse, r.mbe, r.r2, r.medae, r.skill, index.data_mode])),
                  )
                }
              >
                Metrics (CSV)
              </Btn>
            }
          >
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>#</th><th>Model</th><th class="text-right">MAE</th><th class="text-right">RMSE</th><th class="text-right">Mean bias</th><th class="text-right">R²</th><th class="text-right">Median AE</th><th class="text-right">Skill vs baseline</th><th class="text-right">Samples</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.ranking.map((r, i) => (
                    <tr>
                      <td>{i + 1}</td>
                      <td class="whitespace-nowrap"><Swatch keyName={r.key} all={allKeys} /> {label(r.key)}</td>
                      <td class="text-right font-semibold">{num(r.mae)}</td>
                      <td class="text-right">{num(r.rmse)}</td>
                      <td class="text-right">{num(r.mbe)}</td>
                      <td class="text-right">{num(r.r2, 3)}</td>
                      <td class="text-right">{num(r.medae)}</td>
                      <td class="text-right">{r.key === baselineKey ? '—' : pct(r.skill)}</td>
                      <td class="text-right">{r.n.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p class="mt-2 text-xs text-muted">Error metrics in EUR/MWh. Mean bias = mean(forecast − actual). MAPE is not reported because prices can be zero.</p>
          </Panel>

          <Panel
            title="Actual vs predicted prices"
            description="Offline (backtest) predictions are drawn dashed to distinguish them from live published forecasts. Shows the 7 delivery days ending on the selected date."
            actions={<div class="w-44"><DateInput id="off-chart-end" label="Window end" value={chartEnd} min={from} max={to} onChange={setChartEnd} /></div>}
          >
            {(() => {
              const start = addDaysIso(chartEnd, -6);
              const w = analysis.dates.map((d, i) => (d >= start && d <= chartEnd ? i : -1)).filter((i) => i >= 0);
              const x = w.map((i) => localNaive(analysis.starts[i]));
              return (
                <PlotlyChart
                  ariaLabel="Actual versus offline predicted prices"
                  filename={`${expId}_actual-vs-predicted`}
                  revision={`${expId}-${chartEnd}-${selected.join()}-${from}-${to}`}
                  traces={(c) => [
                    { x, y: w.map((i) => analysis.actual[i]), type: 'scatter', mode: 'lines', line: { color: c.actual, width: 2, shape: 'hv' }, name: 'Actual DAM price' },
                    ...analysis.ranking.map((r) => ({ x, y: w.map((i) => analysis.per[r.key].pred[i]), type: 'scatter', mode: 'lines', line: { color: colour(c, r.key), width: 1.6, dash: 'dash', shape: 'hv' }, name: label(r.key) })),
                  ]}
                  layout={() => ({ yaxis: { title: { text: 'EUR/MWh' } }, xaxis: { type: 'date' } })}
                />
              );
            })()}
          </Panel>

          <div class="grid gap-6 xl:grid-cols-2">
            <Panel title="Error distribution" description="Distribution of forecast − actual errors (10 EUR/MWh bins).">
              <PlotlyChart
                ariaLabel="Error distribution per model"
                filename={`${expId}_error-distribution`}
                revision={`${expId}-${selected.join()}-${from}-${to}`}
                height={320}
                traces={(c) =>
                  analysis.ranking.map((r) => {
                    const errs = analysis.per[r.key].pred.map((p, i) => (p as number) - (analysis.actual[i] as number));
                    const h = histogram(errs, 10);
                    const total = errs.length || 1;
                    return { x: h.centres, y: h.counts.map((v) => v / total), type: 'scatter', mode: 'lines', line: { color: colour(c, r.key), width: 2, shape: 'spline' }, name: label(r.key), hovertemplate: 'Error %{x:.0f}: %{y:.1%}<extra></extra>' };
                  })
                }
                layout={() => ({ hovermode: 'closest', xaxis: { title: { text: 'Error (EUR/MWh)' }, zeroline: true }, yaxis: { title: { text: 'Share of intervals' }, tickformat: '.0%' } })}
              />
            </Panel>
            <Panel title="Performance by time of day" description="MAE by local delivery period start time.">
              {(() => {
                const order = [...new Set(analysis.starts.map((s) => localTime(s)))].sort();
                return (
                  <PlotlyChart
                    ariaLabel="MAE by time of day per model"
                    filename={`${expId}_mae-by-time-of-day`}
                    revision={`${expId}-${selected.join()}-${from}-${to}`}
                    height={320}
                    traces={(c) =>
                      analysis.ranking.map((r) => {
                        const g = metricsByGroup(analysis.slots, analysis.per[r.key].pred, analysis.actual);
                        return { x: order, y: order.map((s) => g.get(s)?.mae ?? null), type: 'scatter', mode: 'lines', line: { color: colour(c, r.key), width: 2 }, name: label(r.key) };
                      })
                    }
                    layout={() => ({ xaxis: { type: 'category', title: { text: 'Local time' }, nticks: 12 }, yaxis: { title: { text: 'MAE (EUR/MWh)' }, rangemode: 'tozero' } })}
                  />
                );
              })()}
            </Panel>
          </div>

          <Panel title="Monthly performance" description="MAE per calendar month of delivery.">
            {(() => {
              const months = [...new Set(analysis.months)].sort();
              return (
                <PlotlyChart
                  ariaLabel="Monthly MAE per model"
                  filename={`${expId}_monthly-mae`}
                  revision={`${expId}-${selected.join()}-${from}-${to}`}
                  height={300}
                  traces={(c) =>
                    analysis.ranking.map((r) => {
                      const g = metricsByGroup(analysis.months, analysis.per[r.key].pred, analysis.actual);
                      return { x: months.map((m) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`), y: months.map((m) => g.get(m)?.mae ?? null), type: 'bar', marker: { color: colour(c, r.key) }, name: label(r.key) };
                    })
                  }
                  layout={() => ({ barmode: 'group', bargap: 0.25, bargroupgap: 0.08, hovermode: 'closest', yaxis: { title: { text: 'MAE (EUR/MWh)' } } })}
                />
              );
            })()}
          </Panel>

          <div class="grid gap-6">
            <Panel title="Seasonal performance">
              <GroupTable keys={analysis.ranking.map((r) => r.key)} label={label} groupKeys={analysis.seasons} preds={analysis.per} actual={analysis.actual} order={['Winter', 'Spring', 'Summer', 'Autumn']} />
            </Panel>
            <Panel title="Price-regime performance" description={`Zero-price: actual ≤ ${market.regimes.zeroPriceMax} EUR/MWh. High-price: actual ≥ ${market.regimes.highPriceMin} EUR/MWh. Thresholds are pre-declared.`}>
              <div class="table-wrap">
                <table class="data-table">
                  <thead><tr><th>Model</th><th>Regime</th><th class="text-right">MAE</th><th class="text-right">Mean bias</th><th class="text-right">Samples</th></tr></thead>
                  <tbody>
                    {analysis.ranking.flatMap((r) =>
                      ([['Zero-price', analysis.zeroIdx], ['High-price', analysis.highIdx]] as const).map(([name, ix]) => {
                        const m = computeMetrics(pick(analysis.per[r.key].pred, ix as number[]), pick(analysis.actual, ix as number[]));
                        return (<tr><td class="whitespace-nowrap">{label(r.key)}</td><td>{name}</td><td class="text-right">{num(m.mae)}</td><td class="text-right">{num(m.mbe)}</td><td class="text-right">{m.n}</td></tr>);
                      }),
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <Panel title="Model descriptions">
            <ul class="grid gap-4 md:grid-cols-2">
              {allKeys.map((k) => {
                const [id, v] = k.split('@');
                const m = registry.models.find((x) => x.model_id === id);
                const ver = m?.versions.find((x) => x.model_version === v);
                return (
                  <li class="rounded-xl border border-line p-4">
                    <p class="font-semibold text-fg">{label(k)}</p>
                    <p class="text-xs text-muted">{m?.family} · status: {ver?.status ?? 'unknown'}</p>
                    <p class="mt-2 text-sm text-muted">{m?.description}</p>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </>
      )}
    </div>
  );
}

function Swatch({ keyName, all }: { keyName: string; all: string[] }) {
  const i = all.indexOf(keyName);
  return <span class="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: `var(--series-${(i % 8) + 1})` }} aria-hidden="true" />;
}

function GroupTable({ keys, label, groupKeys, preds, actual, order }: { keys: string[]; label: (k: string) => string; groupKeys: string[]; preds: Record<string, { pred: (number | null)[] }>; actual: (number | null)[]; order: string[] }) {
  const present = order.filter((o) => groupKeys.includes(o));
  return (
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>Model</th>{present.map((p) => <th class="text-right">{p} MAE</th>)}</tr></thead>
        <tbody>
          {keys.map((k) => {
            const g = metricsByGroup(groupKeys, preds[k].pred, actual);
            return (<tr><td class="whitespace-nowrap">{label(k)}</td>{present.map((p) => <td class="text-right">{num(g.get(p)?.mae)} <span class="text-xs text-muted">({g.get(p)?.n ?? 0})</span></td>)}</tr>);
          })}
        </tbody>
      </table>
      <p class="px-3 py-2 text-xs text-muted">Sample counts (intervals) in parentheses.</p>
    </div>
  );
}

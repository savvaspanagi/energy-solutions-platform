import { useEffect, useMemo, useState } from 'preact/hooks';
import { fetchData, downloadText } from '../../lib/market/client';
import type { ForecastIndex, ForecastIndexEntry, ActualsIndexEntry } from '../../lib/market/public-types';
import type { ActualsFile, ForecastFile, ModelRegistryFile, StatusFile } from '../../lib/market/schemas';
import { addDaysIso, localDateTime, longDate, num, todayInMarket } from '../../lib/format';
import { href, dataUrl } from '../../lib/paths';
import { Btn, DateInput, DemoBanner, EmptyState, ErrorBox, Loading, Panel, Select, StatTile, StatusPill } from './ui';
import { ForecastDayChart, ForecastTable, forecastCsv } from './forecast-common';

interface Ctx {
  index: ForecastIndex;
  actualsIdx: ActualsIndexEntry[];
  status: StatusFile;
  registry: ModelRegistryFile;
}

function readQuery(): { date?: string; id?: string } {
  const p = new URLSearchParams(location.search);
  return { date: p.get('date') ?? undefined, id: p.get('id') ?? undefined };
}

export default function ForecastDashboard() {
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState<string>('');
  const [forecastId, setForecastId] = useState<string>('');
  const [forecast, setForecast] = useState<ForecastFile | null>(null);
  const [actual, setActual] = useState<ActualsFile | null>(null);
  const [showActual, setShowActual] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchData<ForecastIndex>('forecasts/index.json'),
      fetchData<{ days: ActualsIndexEntry[] }>('actuals/index.json'),
      fetchData<StatusFile>('status.json'),
      fetchData<ModelRegistryFile>('models/registry.json'),
    ])
      .then(([index, a, status, registry]) => {
        setCtx({ index, actualsIdx: a.days, status, registry });
        const q = readQuery();
        const op = index.forecasts.filter((f) => f.role === 'operational');
        const byId = q.id ? index.forecasts.find((f) => f.forecast_id === q.id) : undefined;
        const d = byId?.delivery_date ?? (q.date && index.forecasts.some((f) => f.delivery_date === q.date) ? q.date : op[0]?.delivery_date ?? index.forecasts[0]?.delivery_date ?? '');
        setDate(d);
        if (byId) setForecastId(byId.forecast_id);
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  const dates = useMemo(() => [...new Set(ctx?.index.forecasts.map((f) => f.delivery_date) ?? [])].sort(), [ctx]);
  const revisions = useMemo(() => (ctx?.index.forecasts ?? []).filter((f) => f.delivery_date === date).sort((a, b) => a.revision - b.revision), [ctx, date]);

  // default revision: latest operational revision for the selected date
  useEffect(() => {
    if (!revisions.length) return;
    if (!revisions.some((r) => r.forecast_id === forecastId)) {
      const op = revisions.filter((r) => r.role === 'operational');
      setForecastId((op.at(-1) ?? revisions.at(-1))!.forecast_id);
    }
  }, [revisions]);

  const entry: ForecastIndexEntry | undefined = ctx?.index.forecasts.find((f) => f.forecast_id === forecastId);

  useEffect(() => {
    if (!entry || !ctx) return;
    setForecast(null);
    const actEntry = ctx.actualsIdx.find((a) => a.delivery_date === entry.delivery_date);
    Promise.all([fetchData<ForecastFile>(entry.files.json), actEntry ? fetchData<ActualsFile>(actEntry.file) : Promise.resolve(null)])
      .then(([f, a]) => {
        setForecast(f);
        setActual(a);
        const url = new URL(location.href);
        url.searchParams.set('id', f.forecast_id);
        url.searchParams.delete('date');
        history.replaceState(null, '', url);
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, [entry?.forecast_id]);

  if (error) return <ErrorBox error={error} />;
  if (!ctx) return <Loading />;
  const demo = ctx.index.data_mode === 'demo';
  if (ctx.index.forecasts.length === 0)
    return (
      <EmptyState title="No forecasts have been published yet">
        The forecasting engine has not published any forecasts to this platform yet. Once operational forecasts are published and verified, the latest forecast will appear here.
      </EmptyState>
    );

  const today = todayInMarket();
  const latestOp = ctx.index.forecasts.filter((f) => f.role === 'operational')[0];
  const latestIsCurrent = !!latestOp && latestOp.delivery_date >= today;
  const isLatestSelection = entry?.forecast_id === latestOp?.forecast_id;
  const freshness = entry ? (entry.delivery_date >= today ? 'current' : 'historical') : 'historical';
  const model = ctx.registry.models.find((m) => m.model_id === entry?.model_id);

  return (
    <div class="space-y-6">
      {demo && <DemoBanner />}

      {!latestIsCurrent && (
        <div role="alert" class="rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
          <strong>No current forecast is available.</strong> The most recent operational forecast is for delivery day{' '}
          {latestOp ? longDate(latestOp.delivery_date) : '—'}, which is in the past. It is shown for reference only and must not be used as a current forecast.
        </div>
      )}

      <div class="card grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DateInput id="fc-date" label="Delivery date" value={date} min={dates[0]} max={dates.at(-1)} onChange={(v) => dates.includes(v) && setDate(v)} />
        <Select
          id="fc-rev"
          label="Forecast version (revision)"
          value={forecastId}
          onChange={setForecastId}
          options={revisions.map((r) => ({ value: r.forecast_id, label: `r${r.revision} · ${r.product_label} · ${r.model_id} ${r.model_version}${r.role === 'experimental' ? ' (experimental)' : ''}` }))}
        />
        <div class="flex items-end gap-2">
          <Btn onClick={() => { const i = dates.indexOf(date); if (i > 0) setDate(dates[i - 1]); }}>← Previous day</Btn>
          <Btn onClick={() => { const i = dates.indexOf(date); if (i < dates.length - 1) setDate(dates[i + 1]); }}>Next day →</Btn>
        </div>
        <div class="flex items-end">
          <Btn onClick={() => latestOp && (setDate(latestOp.delivery_date), setForecastId(latestOp.forecast_id))}>Jump to latest</Btn>
        </div>
      </div>

      {!entry || !forecast ? (
        <Loading label="Loading forecast…" />
      ) : (
        <>
          <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatTile label="Average forecast price" value={num(entry.avg_price)} unit="EUR/MWh" />
            <StatTile label="Minimum forecast price" value={num(entry.min_price)} unit="EUR/MWh" />
            <StatTile label="Maximum forecast price" value={num(entry.max_price)} unit="EUR/MWh" />
            <StatTile label="Intervals" value={String(entry.interval_count)} hint="30-minute market time units" />
          </div>

          <Panel
            title={`Forecast for ${longDate(entry.delivery_date)}`}
            description="Published forecast values are immutable. Actual prices are overlaid once official results are available; the forecast itself is never modified."
            actions={
              <>
                <label class="inline-flex items-center gap-2 text-xs text-muted">
                  <input type="checkbox" checked={showActual} disabled={!actual} onChange={(e) => setShowActual((e.target as HTMLInputElement).checked)} />
                  Overlay actual prices {actual ? '' : '(not yet available)'}
                </label>
                <Btn href={dataUrl(entry.files.csv)} download>CSV</Btn>
                <Btn href={dataUrl(entry.files.json)} download>JSON</Btn>
              </>
            }
          >
            <ForecastDayChart forecast={forecast} actual={actual} showActual={showActual} />
          </Panel>

          <div class="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <Panel title="Forecast metadata">
              <dl class="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-[auto_1fr]">
                <Meta k="Status">
                  <span class="flex flex-wrap gap-1.5">
                    <StatusPill status={freshness === 'current' ? 'current' : 'stale'} />
                    <StatusPill status={entry.publication_status} />
                    {isLatestSelection && <span class="badge border-line text-muted">Latest operational</span>}
                  </span>
                </Meta>
                <Meta k="Forecast ID">
                  <a class="link font-mono text-xs" href={href(entry.url)}>{entry.forecast_id}</a>
                </Meta>
                <Meta k="Delivery date">{longDate(entry.delivery_date)} (Europe/Nicosia)</Meta>
                <Meta k="Product">{entry.product_label} · revision {entry.revision} · {entry.role}</Meta>
                <Meta k="Model">{model?.name ?? entry.model_id} · v{entry.model_version}</Meta>
                <Meta k="Data availability cutoff">{localDateTime(entry.data_cutoff_utc)}</Meta>
                <Meta k="Generation timestamp">{localDateTime(entry.generated_at_utc)} <span class="text-xs text-muted">(self-reported)</span></Meta>
                <Meta k="Verified publication">{entry.verified_public_at_utc ? localDateTime(entry.verified_public_at_utc) : <span class="text-muted">Not verified</span>}</Meta>
                <Meta k="Live evaluation">
                  <StatusPill status={entry.live_eligibility} />
                </Meta>
                <Meta k="Last successful update">{localDateTime(ctx.status.pipeline.last_successful_update_utc)}</Meta>
                <Meta k="Pipeline status">{ctx.status.pipeline.message}</Meta>
                <Meta k="Values SHA-256"><span class="break-all font-mono text-xs text-muted">{entry.values_sha256}</span></Meta>
              </dl>
            </Panel>
            <Panel
              title="Forecast values"
              actions={<Btn onClick={() => downloadText(`${forecast.forecast_id}${actual ? '-with-actuals' : ''}.csv`, forecastCsv(forecast, actual))}>Download table (CSV)</Btn>}
            >
              <ForecastTable forecast={forecast} actual={showActual ? actual : null} />
            </Panel>
          </div>
          <p class="text-xs text-muted">
            Times are shown in Cyprus local time (Europe/Nicosia); all timestamps are stored in UTC. Price unit: EUR/MWh. Next delivery day: {longDate(addDaysIso(today, 1))}.
          </p>
        </>
      )}
    </div>
  );
}

function Meta({ k, children }: { k: string; children: any }) {
  return (
    <>
      <dt class="font-medium text-muted">{k}</dt>
      <dd class="text-fg">{children}</dd>
    </>
  );
}

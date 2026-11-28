import { useEffect, useMemo, useState } from 'preact/hooks';
import { fetchData, downloadText } from '../../lib/market/client';
import type { ForecastIndex, ForecastIndexEntry } from '../../lib/market/public-types';
import { localDateOf, localDateTime, num } from '../../lib/format';
import { href, dataUrl } from '../../lib/paths';
import { toCsv } from '../../lib/market/csv';
import { Btn, DateInput, DemoBanner, EmptyState, ErrorBox, Loading, Panel, Select, StatusPill } from './ui';

const PAGE = 40;

export default function ArchiveBrowser() {
  const [index, setIndex] = useState<ForecastIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dFrom, setDFrom] = useState('');
  const [dTo, setDTo] = useState('');
  const [pFrom, setPFrom] = useState('');
  const [pTo, setPTo] = useState('');
  const [model, setModel] = useState('all');
  const [role, setRole] = useState('all');
  const [pub, setPub] = useState('all');
  const [revs, setRevs] = useState<'all' | 'first' | 'latest'>('all');
  const [page, setPage] = useState(0);
  const [month, setMonth] = useState('');

  useEffect(() => {
    fetchData<ForecastIndex>('forecasts/index.json')
      .then((i) => {
        setIndex(i);
        setMonth(i.forecasts[0]?.delivery_date.slice(0, 7) ?? '');
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  const models = useMemo(() => [...new Set(index?.forecasts.map((f) => `${f.model_id}@${f.model_version}`) ?? [])].sort(), [index]);
  const filtered = useMemo(() => {
    if (!index) return [];
    let list = index.forecasts.filter((f) => {
      const pubDate = localDateOf(f.verified_public_at_utc ?? f.generated_at_utc);
      return (
        (!dFrom || f.delivery_date >= dFrom) &&
        (!dTo || f.delivery_date <= dTo) &&
        (!pFrom || pubDate >= pFrom) &&
        (!pTo || pubDate <= pTo) &&
        (model === 'all' || `${f.model_id}@${f.model_version}` === model) &&
        (role === 'all' || f.role === role) &&
        (pub === 'all' || f.publication_status === pub)
      );
    });
    if (revs !== 'all') {
      const pickRev = new Map<string, ForecastIndexEntry>();
      for (const f of list) {
        const cur = pickRev.get(f.delivery_date);
        if (!cur || (revs === 'first' ? f.revision < cur.revision : f.revision > cur.revision)) pickRev.set(f.delivery_date, f);
      }
      list = list.filter((f) => pickRev.get(f.delivery_date) === f);
    }
    return list;
  }, [index, dFrom, dTo, pFrom, pTo, model, role, pub, revs]);

  useEffect(() => setPage(0), [filtered.length]);

  if (error) return <ErrorBox error={error} />;
  if (!index) return <Loading />;
  if (index.forecasts.length === 0)
    return <EmptyState title="The archive is empty">No forecasts have been published yet. Every published forecast will be archived here permanently with its own identifier and URL.</EmptyState>;

  const byDate = new Map<string, number>();
  index.forecasts.forEach((f) => byDate.set(f.delivery_date, (byDate.get(f.delivery_date) ?? 0) + 1));
  const rows = filtered.slice(page * PAGE, (page + 1) * PAGE);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));

  return (
    <div class="space-y-6">
      {index.data_mode === 'demo' && <DemoBanner />}
      <div class="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <Panel title="Calendar" description="Delivery days with published forecasts. Select a day to filter.">
          <Calendar month={month} setMonth={setMonth} counts={byDate} selected={dFrom && dFrom === dTo ? dFrom : ''} onPick={(d) => (setDFrom(d), setDTo(d))} />
        </Panel>
        <div class="card grid content-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DateInput id="ar-dfrom" label="Delivery date from" value={dFrom} onChange={setDFrom} />
          <DateInput id="ar-dto" label="Delivery date to" value={dTo} onChange={setDTo} />
          <DateInput id="ar-pfrom" label="Publication date from" value={pFrom} onChange={setPFrom} />
          <DateInput id="ar-pto" label="Publication date to" value={pTo} onChange={setPTo} />
          <Select id="ar-model" label="Model version" value={model} onChange={setModel} options={[{ value: 'all', label: 'All models' }, ...models.map((m) => ({ value: m, label: m.replace('@', ' v') }))]} />
          <Select id="ar-role" label="Role" value={role} onChange={setRole} options={[{ value: 'all', label: 'All' }, { value: 'operational', label: 'Operational' }, { value: 'experimental', label: 'Experimental' }]} />
          <Select id="ar-pub" label="Publication verification" value={pub} onChange={setPub} options={[{ value: 'all', label: 'All' }, { value: 'verified', label: 'Verified' }, { value: 'pending', label: 'Verification pending' }, { value: 'verification_failed', label: 'Verification failed' }]} />
          <Select id="ar-revs" label="Revisions" value={revs} onChange={(v) => setRevs(v as any)} options={[{ value: 'all', label: 'All revisions' }, { value: 'first', label: 'First revision per day' }, { value: 'latest', label: 'Latest revision per day' }]} />
          <div class="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-4">
            <Btn onClick={() => { setDFrom(''); setDTo(''); setPFrom(''); setPTo(''); setModel('all'); setRole('all'); setPub('all'); setRevs('all'); }}>Reset filters</Btn>
            <Btn href={dataUrl('forecasts/index.csv')} download>Full index (CSV)</Btn>
            <Btn href={dataUrl('forecasts/index.json')} download>Full index (JSON)</Btn>
            <Btn
              onClick={() =>
                downloadText(
                  'forecast-archive-selection.csv',
                  toCsv(['forecast_id', 'delivery_date', 'revision', 'product', 'role', 'model_id', 'model_version', 'generated_at_utc', 'verified_public_at_utc', 'publication_status', 'live_eligibility', 'mae', 'json_url', 'data_mode'], filtered.map((f) => [f.forecast_id, f.delivery_date, f.revision, f.product_label, f.role, f.model_id, f.model_version, f.generated_at_utc, f.verified_public_at_utc, f.publication_status, f.live_eligibility, f.mae, new URL(dataUrl(f.files.json), location.origin).toString(), index.data_mode])),
                )
              }
            >
              Selection (CSV)
            </Btn>
          </div>
        </div>
      </div>

      <Panel title={`${filtered.length.toLocaleString()} forecast${filtered.length === 1 ? '' : 's'}`} description="Forecast values are immutable. Error metrics against actual prices are informational; only selected, verified-on-time forecasts count towards live performance.">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Forecast ID</th><th>Delivery day</th><th>Product</th><th>Model</th><th>Generated</th><th>Verified public</th><th>Publication</th><th>Live evaluation</th><th class="text-right">MAE</th><th>Data</th></tr>
            </thead>
            <tbody>
              {rows.map((f) => (
                <tr>
                  <td><a class="link font-mono text-xs" href={href(f.url)}>{f.forecast_id}</a></td>
                  <td class="whitespace-nowrap">{f.delivery_date}</td>
                  <td class="whitespace-nowrap">{f.product_label}{f.role === 'experimental' && <span class="ml-1 text-xs text-muted">(exp.)</span>}</td>
                  <td class="whitespace-nowrap">{f.model_id} v{f.model_version}</td>
                  <td class="whitespace-nowrap text-xs">{localDateTime(f.generated_at_utc)}</td>
                  <td class="whitespace-nowrap text-xs">{localDateTime(f.verified_public_at_utc)}</td>
                  <td><StatusPill status={f.publication_status} /></td>
                  <td>{f.selected_for_live ? <StatusPill status="evaluated" /> : <StatusPill status={f.live_eligibility} />}</td>
                  <td class="text-right">{num(f.mae)}</td>
                  <td class="whitespace-nowrap text-xs">
                    <a class="link" href={dataUrl(f.files.csv)} download>CSV</a> · <a class="link" href={dataUrl(f.files.json)} download>JSON</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div class="mt-3 flex items-center justify-between text-sm text-muted">
          <span>Page {page + 1} of {pages}</span>
          <div class="flex gap-2">
            <Btn onClick={() => setPage((p) => Math.max(0, p - 1))}>← Previous</Btn>
            <Btn onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}>Next →</Btn>
          </div>
        </div>
      </Panel>
    </div>
  );
}

function Calendar({ month, setMonth, counts, selected, onPick }: { month: string; setMonth: (m: string) => void; counts: Map<string, number>; selected: string; onPick: (d: string) => void }) {
  if (!month) return null;
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // Monday first
  const shift = (d: number) => {
    const t = new Date(Date.UTC(y, m - 1 + d, 1));
    setMonth(t.toISOString().slice(0, 7));
  };
  const cells: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysIn }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  return (
    <div>
      <div class="mb-2 flex items-center justify-between">
        <button type="button" class="btn-secondary px-2 py-1 text-xs" onClick={() => shift(-1)} aria-label="Previous month">←</button>
        <span class="text-sm font-semibold text-fg">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</span>
        <button type="button" class="btn-secondary px-2 py-1 text-xs" onClick={() => shift(1)} aria-label="Next month">→</button>
      </div>
      <div class="grid grid-cols-7 gap-1 text-center text-xs" role="grid">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <div class="py-1 font-medium text-muted" role="columnheader">{d}</div>)}
        {cells.map((d) => {
          if (!d) return <div />;
          const n = counts.get(d) ?? 0;
          return (
            <button
              type="button"
              disabled={!n}
              onClick={() => onPick(d)}
              aria-label={`${d}: ${n} forecast${n === 1 ? '' : 's'}`}
              aria-pressed={selected === d}
              class={`relative rounded-md py-1.5 ${selected === d ? 'bg-brand text-white' : n ? 'bg-brand/10 font-semibold text-fg hover:bg-brand/20' : 'text-muted/60'}`}
            >
              {Number(d.slice(8))}
              {n > 1 && <span class="absolute right-0.5 top-0 text-[9px] text-brand">{n}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

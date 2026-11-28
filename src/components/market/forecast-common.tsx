import PlotlyChart from '../charts/PlotlyChart';
import type { ForecastFile, ActualsFile } from '../../lib/market/schemas';
import { localTime, num, utcOffsetLabel } from '../../lib/format';
import { toCsv } from '../../lib/market/csv';

/**
 * Single-delivery-day chart. The x axis is the sequential market period (1…46/48/50) labelled
 * with local wall-clock time, so DST days (repeated or skipped local hours) render correctly.
 */
export function ForecastDayChart({
  forecast,
  actual,
  showActual = true,
  height = 380,
  role = 'live',
}: {
  forecast: ForecastFile;
  actual: ActualsFile | null;
  showActual?: boolean;
  height?: number;
  role?: 'live' | 'offline';
}) {
  const x = forecast.intervals.map((iv) => iv.period);
  const labels = forecast.intervals.map((iv) => `${localTime(iv.delivery_start_utc)} (${utcOffsetLabel(iv.delivery_start_utc)})`);
  const tickEvery = Math.max(1, Math.round(forecast.intervals.length / 12));
  const tickvals = x.filter((_, i) => i % tickEvery === 0);
  const ticktext = forecast.intervals.filter((_, i) => i % tickEvery === 0).map((iv) => localTime(iv.delivery_start_utc));
  const hasQ = forecast.intervals.some((iv) => iv.p10 != null && iv.p90 != null);
  const actualMap = new Map(actual?.intervals.map((iv) => [iv.delivery_start_utc, iv.price]) ?? []);
  const actualY = forecast.intervals.map((iv) => actualMap.get(iv.delivery_start_utc) ?? null);

  return (
    <PlotlyChart
      ariaLabel={`Day-ahead price forecast for ${forecast.delivery_date}${showActual && actual ? ' with actual market prices' : ''}, in EUR/MWh by 30-minute interval.`}
      filename={`${forecast.forecast_id}`}
      height={height}
      revision={`${forecast.forecast_id}-${showActual}-${actual?.delivery_date ?? ''}`}
      traces={(c) => {
        const t: any[] = [];
        if (hasQ) {
          t.push({ x, y: forecast.intervals.map((iv) => iv.p90), type: 'scatter', mode: 'lines', line: { width: 0, shape: 'hv' }, hoverinfo: 'skip', showlegend: false, name: 'P90' });
          t.push({
            x,
            y: forecast.intervals.map((iv) => iv.p10),
            type: 'scatter',
            mode: 'lines',
            fill: 'tonexty',
            fillcolor: c.interval,
            line: { width: 0, shape: 'hv' },
            name: 'Prediction interval (P10–P90)',
            customdata: forecast.intervals.map((iv) => [iv.p10, iv.p90]),
            hovertemplate: 'P10–P90: %{customdata[0]:.2f} – %{customdata[1]:.2f}<extra></extra>',
          });
        }
        t.push({
          x,
          y: forecast.intervals.map((iv) => iv.price),
          type: 'scatter',
          mode: 'lines',
          line: { color: role === 'live' ? c.live : c.offline, width: 2, shape: 'hv' },
          name: role === 'live' ? 'Published forecast' : 'Offline prediction',
          text: labels,
          hovertemplate: '%{text}<br>Forecast: %{y:.2f} EUR/MWh<extra></extra>',
        });
        if (showActual && actual) {
          t.push({
            x,
            y: actualY,
            type: 'scatter',
            mode: 'lines',
            connectgaps: false,
            line: { color: c.actual, width: 2, shape: 'hv' },
            name: 'Actual DAM price',
            hovertemplate: 'Actual: %{y:.2f} EUR/MWh<extra></extra>',
          });
        }
        return t;
      }}
      layout={() => ({
        hovermode: 'x unified',
        xaxis: { tickvals, ticktext, title: { text: 'Delivery period start (Cyprus local time)' }, range: [0.5, x.length + 0.5] },
        yaxis: { title: { text: 'EUR/MWh' }, rangemode: 'tozero' },
      })}
    />
  );
}

export function forecastCsv(f: ForecastFile, actual: ActualsFile | null): string {
  const a = new Map(actual?.intervals.map((iv) => [iv.delivery_start_utc, iv.price]) ?? []);
  return toCsv(
    ['forecast_id', 'period', 'delivery_start_utc', 'local_start', 'forecast_eur_mwh', 'p10', 'p50', 'p90', 'actual_eur_mwh', 'data_mode'],
    f.intervals.map((iv) => [f.forecast_id, iv.period, iv.delivery_start_utc, localTime(iv.delivery_start_utc), iv.price, iv.p10 ?? null, iv.p50 ?? null, iv.p90 ?? null, a.get(iv.delivery_start_utc) ?? null, f.data_mode]),
  );
}

export function ForecastTable({ forecast, actual }: { forecast: ForecastFile; actual: ActualsFile | null }) {
  const a = new Map(actual?.intervals.map((iv) => [iv.delivery_start_utc, iv.price]) ?? []);
  const hasQ = forecast.intervals.some((iv) => iv.p10 != null);
  return (
    <div class="table-wrap max-h-[28rem] overflow-y-auto">
      <table class="data-table">
        <caption class="sr-only">Forecast values for delivery day {forecast.delivery_date} in EUR/MWh</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Local start</th>
            <th scope="col">UTC start</th>
            <th scope="col" class="text-right">Forecast</th>
            {hasQ && <th scope="col" class="text-right">P10</th>}
            {hasQ && <th scope="col" class="text-right">P90</th>}
            {actual && <th scope="col" class="text-right">Actual</th>}
            {actual && <th scope="col" class="text-right">Error</th>}
          </tr>
        </thead>
        <tbody>
          {forecast.intervals.map((iv) => {
            const act = a.get(iv.delivery_start_utc);
            return (
              <tr>
                <td>{iv.period}</td>
                <td>
                  {localTime(iv.delivery_start_utc)} <span class="text-xs text-muted">{utcOffsetLabel(iv.delivery_start_utc)}</span>
                </td>
                <td class="font-mono text-xs text-muted">{iv.delivery_start_utc.slice(11, 16)}Z</td>
                <td class="text-right font-medium">{num(iv.price)}</td>
                {hasQ && <td class="text-right text-muted">{num(iv.p10)}</td>}
                {hasQ && <td class="text-right text-muted">{num(iv.p90)}</td>}
                {actual && <td class="text-right">{num(act)}</td>}
                {actual && <td class="text-right">{act == null ? '—' : num(iv.price - act)}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Chart + table island for a permanent archive page. */
import { useEffect, useState } from 'preact/hooks';
import { fetchData, downloadText } from '../../lib/market/client';
import type { ActualsFile, ForecastFile } from '../../lib/market/schemas';
import { ErrorBox, Loading, Panel, Btn } from './ui';
import { ForecastDayChart, ForecastTable, forecastCsv } from './forecast-common';

export default function ForecastDetail({ file, actualsFile }: { file: string; actualsFile: string | null }) {
  const [f, setF] = useState<ForecastFile | null>(null);
  const [a, setA] = useState<ActualsFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    Promise.all([fetchData<ForecastFile>(file), actualsFile ? fetchData<ActualsFile>(actualsFile) : Promise.resolve(null)])
      .then(([x, y]) => (setF(x), setA(y)))
      .catch((e) => setError(String(e.message ?? e)));
  }, []);
  if (error) return <ErrorBox error={error} />;
  if (!f) return <Loading label="Loading forecast values…" />;
  return (
    <div class="space-y-6">
      <Panel title="Original forecast and actual prices" description="Published values (immutable) with official results overlaid when available.">
        <ForecastDayChart forecast={f} actual={a} />
      </Panel>
      <Panel title="Values" actions={<Btn onClick={() => downloadText(`${f.forecast_id}-with-actuals.csv`, forecastCsv(f, a))}>Forecast + actuals (CSV)</Btn>}>
        <ForecastTable forecast={f} actual={a} />
      </Panel>
    </div>
  );
}

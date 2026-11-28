/**
 * Forecast identifiers, revisions and append-only integrity checks.
 */

/** Permanent forecast identifier for a delivery date and revision number. */
export function makeForecastId(deliveryDate: string, revision: number): string {
  if (!Number.isInteger(revision) || revision < 1 || revision > 999) throw new Error(`invalid revision ${revision}`);
  return `cydam-${deliveryDate}-r${String(revision).padStart(2, '0')}`;
}

export function parseForecastId(id: string): { deliveryDate: string; revision: number } | null {
  const m = /^cydam-(\d{4}-\d{2}-\d{2})-r(\d{2,3})$/.exec(id);
  return m ? { deliveryDate: m[1], revision: Number(m[2]) } : null;
}

/** Next revision number for a delivery date given already-published forecast ids. */
export function nextRevision(deliveryDate: string, existingIds: string[]): number {
  const revs = existingIds
    .map(parseForecastId)
    .filter((p): p is NonNullable<typeof p> => !!p && p.deliveryDate === deliveryDate)
    .map((p) => p.revision);
  return revs.length ? Math.max(...revs) + 1 : 1;
}

/** Repository path of an immutable forecast file. */
export function forecastPath(deliveryDate: string, forecastId: string): string {
  const [y, m] = deliveryDate.split('-');
  return `forecasts/${y}/${m}/${forecastId}.json`;
}

export function actualsPath(deliveryDate: string): string {
  const [y, m] = deliveryDate.split('-');
  return `actuals/${y}/${m}/${deliveryDate}.json`;
}

export interface ForecastIdentity {
  forecast_id: string;
  delivery_date: string;
  revision: number;
  generated_at_utc: string;
}

/** Structural integrity of the full forecast set: unique ids and contiguous revisions per date. */
export function checkRevisionIntegrity(items: ForecastIdentity[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const byDate = new Map<string, ForecastIdentity[]>();
  for (const f of items) {
    if (seen.has(f.forecast_id)) errors.push(`duplicate forecast_id ${f.forecast_id}`);
    seen.add(f.forecast_id);
    const list = byDate.get(f.delivery_date) ?? [];
    list.push(f);
    byDate.set(f.delivery_date, list);
  }
  for (const [date, list] of byDate) {
    const revs = list.map((f) => f.revision).sort((a, b) => a - b);
    revs.forEach((r, i) => {
      if (r !== i + 1) errors.push(`revisions for ${date} must be contiguous from 1 (found ${revs.join(', ')})`);
    });
    const sorted = [...list].sort((a, b) => a.revision - b.revision);
    for (let i = 1; i < sorted.length; i++) {
      if (Date.parse(sorted[i].generated_at_utc) < Date.parse(sorted[i - 1].generated_at_utc)) {
        errors.push(`${sorted[i].forecast_id} was generated before ${sorted[i - 1].forecast_id}; revisions must follow generation order`);
      }
    }
  }
  return [...new Set(errors)];
}

/**
 * Append-only check for immutable files: every file that existed before must still exist with
 * byte-identical content. New files are allowed.
 */
export function diffAppendOnly(previous: Map<string, string>, current: Map<string, string>): string[] {
  const errors: string[] = [];
  for (const [path, content] of previous) {
    if (!current.has(path)) errors.push(`published file was deleted: ${path}`);
    else if (current.get(path) !== content) errors.push(`published file was modified: ${path}`);
  }
  return errors;
}

/** The ledger may only grow: previous events must be an unchanged prefix of current events. */
export function ledgerAppendOnly(previous: unknown[], current: unknown[]): string[] {
  if (current.length < previous.length) return [`ledger shrank from ${previous.length} to ${current.length} events`];
  const errors: string[] = [];
  previous.forEach((e, i) => {
    if (JSON.stringify(e) !== JSON.stringify(current[i])) errors.push(`ledger event #${i + 1} was modified`);
  });
  return errors;
}

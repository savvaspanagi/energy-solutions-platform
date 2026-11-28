/** Small shared UI primitives for the market dashboards (Preact). */
import type { ComponentChildren } from 'preact';
import { disclaimers } from '../../config/market';

export function DemoBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div role="note" class="rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
      <strong class="font-semibold">Demonstration data. </strong>
      {compact ? 'Synthetic values — not genuine market data or forecasting performance.' : disclaimers.demo}
    </div>
  );
}

export function StatTile({ label, value, unit, hint }: { label: string; value: string; unit?: string; hint?: string }) {
  return (
    <div class="rounded-xl border border-line bg-surface p-4">
      <p class="text-xs font-medium text-muted">{label}</p>
      <p class="mt-1">
        <span class="stat-value">{value}</span>
        {unit && <span class="ml-1 text-xs text-muted">{unit}</span>}
      </p>
      {hint && <p class="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Panel({ title, description, children, actions }: { title: string; description?: string; children: ComponentChildren; actions?: ComponentChildren }) {
  return (
    <section class="card">
      <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="h3">{title}</h2>
          {description && <p class="mt-1 max-w-3xl text-sm text-muted">{description}</p>}
        </div>
        {actions && <div class="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function Loading({ label = 'Loading data…' }: { label?: string }) {
  return (
    <div class="flex items-center gap-3 rounded-xl border border-line bg-surface p-6 text-sm text-muted" role="status">
      <span class="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-brand" aria-hidden="true" />
      {label}
    </div>
  );
}

export function ErrorBox({ error }: { error: string }) {
  return (
    <div role="alert" class="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-800 dark:text-red-300">
      Data could not be loaded: {error}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ComponentChildren }) {
  return (
    <div class="rounded-2xl border border-dashed border-line bg-surface-2 p-8 text-center">
      <p class="text-base font-semibold text-fg">{title}</p>
      {children && <div class="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted">{children}</div>}
    </div>
  );
}

const statusStyles: Record<string, string> = {
  verified: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  eligible: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  evaluated: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  current: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  pending: 'border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  pending_actuals: 'border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-300',
  unverified: 'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  not_published: 'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  stale: 'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300',
  late: 'border-orange-500/50 bg-orange-500/10 text-orange-800 dark:text-orange-300',
  not_operational: 'border-line bg-surface-2 text-muted',
  missing: 'border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300',
  failed: 'border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300',
  verification_failed: 'border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300',
  integrity_error: 'border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300',
  invalid_timestamps: 'border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300',
};

export const statusLabels: Record<string, string> = {
  verified: 'Verified',
  eligible: 'Eligible (verified on time)',
  evaluated: 'Evaluated',
  current: 'Current',
  pending: 'Verification pending',
  pending_actuals: 'Awaiting results',
  unverified: 'Unverified',
  not_published: 'Not published',
  stale: 'Stale',
  late: 'Published too late',
  not_operational: 'Experimental (excluded)',
  missing: 'Missing',
  failed: 'Failed run',
  verification_failed: 'Verification failed',
  integrity_error: 'Integrity error',
  invalid_timestamps: 'Invalid timestamps',
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span class={`badge whitespace-nowrap ${statusStyles[status] ?? 'border-line text-muted'}`}>
      {statusLabels[status] ?? status}
    </span>
  );
}

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  id,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  id: string;
}) {
  return (
    <div>
      <label class="label" for={id}>
        {label}
      </label>
      <select id={id} class="input w-full" value={value} onChange={(e) => onChange((e.target as HTMLSelectElement).value as T)}>
        {options.map((o) => (
          <option value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

export function DateInput({ label, value, min, max, onChange, id }: { label: string; value: string; min?: string; max?: string; onChange: (v: string) => void; id: string }) {
  return (
    <div>
      <label class="label" for={id}>
        {label}
      </label>
      <input id={id} type="date" class="input w-full" value={value} min={min} max={max} onChange={(e) => onChange((e.target as HTMLInputElement).value)} />
    </div>
  );
}

export function Btn({ onClick, children, href, download }: { onClick?: () => void; children: ComponentChildren; href?: string; download?: boolean | string }) {
  if (href)
    return (
      <a class="btn-secondary px-3 py-1.5 text-xs" href={href} download={download}>
        {children}
      </a>
    );
  return (
    <button type="button" class="btn-secondary px-3 py-1.5 text-xs" onClick={onClick}>
      {children}
    </button>
  );
}

/** Fixed colour slot per model key (follows the entity, never its rank). */
export function modelColour(allKeys: string[], key: string, palette: string[]): string {
  const i = allKeys.indexOf(key);
  return palette[(i < 0 ? 0 : i) % palette.length];
}

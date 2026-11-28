/**
 * Base-path aware URL helpers. Never hardcode absolute paths such as "/about/" —
 * the site is served under a configurable base (e.g. /energy-solutions-platform/).
 */

function base(): string {
  // import.meta.env.BASE_URL is set by Astro/Vite from `base` in astro.config.mjs.
  const b = (import.meta as any).env?.BASE_URL ?? '/';
  return b.endsWith('/') ? b : `${b}/`;
}

/** Build an internal link. `path` is relative to the site root, e.g. 'about/' or 'cyprus-market/forecast/'. */
export function href(path = ''): string {
  if (/^(https?:|mailto:|tel:|#)/.test(path)) return path;
  const clean = path.replace(/^\/+/, '');
  return `${base()}${clean}`;
}

/** URL of a prepared dataset file under public/data/... */
export function dataUrl(path: string): string {
  return href(`data/cyprus-dam/v1/${path.replace(/^\/+/, '')}`);
}

/** Whether `current` (pathname) is within the section `path` (relative, no base). */
export function isActive(current: string, path: string): boolean {
  const target = href(path);
  if (path === '' || path === '/') return current === target || current === target.replace(/\/$/, '');
  return current.startsWith(target);
}

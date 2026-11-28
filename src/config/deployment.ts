/**
 * Deployment configuration — the ONLY place where the public URL and base path are defined.
 *
 * To migrate (company GitHub Organization, renamed repository, custom domain or another host)
 * change these defaults or set the SITE_URL / BASE_PATH environment variables in CI.
 * See docs/deployment.md.
 *
 * This file is imported by astro.config.mjs and must stay free of Astro/Vite-only imports.
 */

/** Default public origin (scheme + host, no path). */
export const DEFAULT_SITE_URL = 'https://savvaspanagi.github.io';

/**
 * Default base path. For a GitHub Pages *project* site this is "/<repository-name>/".
 * For a custom domain or a user/organization root site use "/".
 */
export const DEFAULT_BASE_PATH = '/energy-solutions-platform/';

function env(name: string): string | undefined {
  const value = typeof process !== 'undefined' ? process.env?.[name] : undefined;
  return value && value.trim() !== '' ? value.trim() : undefined;
}

/** Normalise a base path to the form "/segment/" (or "/"). */
export function normaliseBasePath(path: string): string {
  const trimmed = path.trim().replace(/^\/+|\/+$/g, '');
  return trimmed === '' ? '/' : `/${trimmed}/`;
}

export const deployment = {
  siteUrl: (env('SITE_URL') ?? DEFAULT_SITE_URL).replace(/\/+$/, ''),
  basePath: normaliseBasePath(env('BASE_PATH') ?? DEFAULT_BASE_PATH),
} as const;

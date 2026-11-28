// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { deployment } from './src/config/deployment.ts';

// Site URL and base path are configured centrally in src/config/deployment.ts
// (overridable through the SITE_URL and BASE_PATH environment variables).
export default defineConfig({
  site: deployment.siteUrl,
  base: deployment.basePath,
  trailingSlash: 'always',
  output: 'static',
  build: {
    format: 'directory',
  },
  i18n: {
    // English only for now. Add locales here (e.g. 'el') and translations in src/i18n/.
    locales: ['en'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  integrations: [preact(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
    // Plotly is lazily imported only on chart pages; its bundle is intentionally large.
    build: { chunkSizeWarningLimit: 4000 },
  },
});

# Branding

The current identity uses the **temporary working name “SAPEL Energy Solutions”**. Everything brand-related is centralised so the final identity can be applied without editing pages.

## Where things live

| Item | Location |
|---|---|
| Name, short name, tagline, description, legal-status line | `src/config/site.ts` |
| Provisional-name notice in footer | `site.nameIsProvisional` |
| Logo (text mark or image) | `site.logo` → `src/components/brand/Logo.astro`; image files in `public/brand/` |
| Favicon / social image | `public/favicon.svg`, `public/brand/og-image.svg` |
| Brand colours | `site.colors` (exposed as `--brand-*` CSS variables) |
| Surfaces, text, chart colours | `src/styles/global.css` (`:root` and `.dark`) |
| Fonts | `site.typography` + imports in `src/layouts/BaseLayout.astro` (self-hosted @fontsource) |
| Contact details, social links | `site.contact`, `site.social` |
| SEO defaults | `site.seo` |
| UI strings | `src/i18n/ui.ts` |

## Changing the company name
1. Edit `name`, `shortName`, `legalStatus`, `seo.titleTemplate`, `seo.defaultTitle` and `logo.alt` in `src/config/site.ts`.
2. Set `nameIsProvisional: false` once final. Add a legal suffix (e.g. “Ltd”) **only after registration**.
3. Replace `public/brand/og-image.svg` (ideally with a 1200×630 PNG, which social networks support better) and `public/favicon.svg`.
4. Update `README.md` and the `site.description` text.

## Using an image logo
Place `public/brand/logo.svg` (or `.png`) and set `logo: { type: 'image', src: 'brand/logo.svg', alt: '…' }`.

## Colours
- `primary`/`primaryDark`: main brand tone for links, buttons and accents in light/dark mode.
- `accent`/`accentDark`: secondary highlight.
- `energy`: reserved warm highlight.

Check WCAG AA contrast (≥ 4.5:1 for text) for any new primary colour against white (light) and `#0b1220` (dark).

## Chart colour roles
Charts use semantic roles, not brand colours, so that data meaning stays consistent:

| Role | Light | Dark | Use |
|---|---|---|---|
| Actual prices | `#191919` | `#efefef` | Official market results |
| Live forecast | `#257de0` | `#338ced` | Published forecasts (solid line) |
| Offline prediction | categorical palette | categorical palette | Backtest predictions (**dashed** lines) |
| Prediction interval | translucent blue | translucent blue | P10–P90 band |
| Missing | `#9ca3af` | `#6b7280` | Not-evaluated days |

Model series use the validated categorical order (blue, orange, aqua, yellow, magenta, green, violet, red) in the order models are listed, so a model keeps its colour when filters change.

## Visual principles
Clean and technical: grid motifs, restrained gradients, no stock photography, minimal animation (and `prefers-reduced-motion` is respected). No exaggerated marketing claims. Planned services and placeholders are always labelled.

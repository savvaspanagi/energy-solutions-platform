# Branding

The current identity uses the **temporary working name “SAPEL Energy Solutions”**. Everything brand-related is centralised so the final identity can be applied without editing pages. Positioning and messaging are described in [positioning.md](positioning.md).

## Where things live

| Item | Location |
|---|---|
| Name, short name, descriptor, headline, description, differentiator | `src/config/site.ts` |
| Concept notice (shown once, in footer and on Contact) | `site.conceptNotice` |
| Product family name | `site.platformName`; product names in `src/content/products/*.md` |
| Logo (text mark or image) | `site.logo` → `src/components/brand/Logo.astro`; files in `public/brand/` |
| Favicon / social image | `public/favicon.svg`, `public/brand/og-image.svg` |
| Brand colours | `site.colors` (exposed as `--brand-*` CSS variables) |
| Surfaces, text, chart colours | `src/styles/global.css` (`:root` and `:root.dark`) |
| Fonts | `site.typography` + imports in `src/layouts/BaseLayout.astro` (self-hosted @fontsource) |
| Hero illustration, product mockups | `src/components/visual/` |
| Contact details, enquiry topics, social links | `site.contact`, `site.social` |
| SEO defaults | `site.seo` |

## Visual identity

**Concept: grid-to-market.** The identity expresses the company's differentiator, which is connecting the physical operation of networks with the commercial operation of markets.

| Token | Light | Dark | Meaning |
|---|---|---|---|
| Navy (`navy`) | `#0b1b33` | — | Base ink: primary buttons, dark bands, footer |
| Primary (`primary`) | `#1f5bd6` | `#8fb0ff` | Links, eyebrows, interactive accents, digital/software domain |
| Grid teal (`grid`) | `#0e8577` | `#34c9b4` | Physical networks: engineering, grid products |
| Market amber (`market`) | `#b86b00` | `#f5b43d` | Electricity markets: aggregation, trading products |

- **Typography:** IBM Plex Sans (headings 500, body 400) and IBM Plex Mono (eyebrows, tags, technical labels). Plex was chosen for its engineering and industrial heritage and its legibility in data-dense interfaces.
- **Logo mark:** a network node and busbar (teal) connected to a stepped market curve (amber) on navy. It is replaceable via `site.logo`.
- **Layout language:** generous whitespace, large but light-weight headings, thin dividers, 6–8 px radii, light grey panels, dark navy bands for emphasis, and line icons in a single stroke weight.
- **Imagery:** no stock photography. Visuals are technical drawings (single-line diagram → optimisation → price curve) and illustrative interface mockups. Each mockup is captioned *“Illustrative interface — not real data.”*
- **Motion:** minimal (the hero flow line only) and disabled under `prefers-reduced-motion`.

Check WCAG AA contrast (≥ 4.5:1 for text) when changing colours: test `primary` against white and `primaryDark` against `#08121f`.

## Changing the company name
1. Edit `name`, `shortName`, `seo.titleTemplate`, `seo.defaultTitle` and `logo.alt` in `src/config/site.ts`.
2. Product names use the `SAPEL` prefix. Rename them in `src/content/products/*.md` and in `site.platformName`.
3. Set `nameIsProvisional: false` and update or disable `conceptNotice` once the company is established. Add a legal suffix (e.g. “Ltd”) **only after registration**.
4. Replace `public/brand/og-image.svg` (ideally with a 1200×630 PNG, which social networks support better), `public/favicon.svg` and `public/brand/logo.svg`.
5. **Trademark check:** before final adoption, clear the company and product names (GridScope, GridOps, FlexHub, MarketDesk, Forecast) for conflicts in the relevant markets.

## Using an image logo
Place `public/brand/logo.svg` (or `.png`) and set `logo: { type: 'image', src: 'brand/logo.svg', alt: '…' }`.

## Chart colour roles
Charts use semantic roles, not brand colours, so data meaning stays consistent:

| Role | Light | Dark | Use |
|---|---|---|---|
| Actual prices | `#191919` | `#efefef` | Official market results |
| Live forecast | `#257de0` | `#338ced` | Published forecasts (solid line) |
| Offline prediction | categorical palette | categorical palette | Backtest predictions (**dashed** lines) |
| Prediction interval | translucent blue | translucent blue | P10–P90 band |
| Missing | `#9ca3af` | `#6b7280` | Not-evaluated days |

Model series use the validated categorical order (blue, orange, aqua, yellow, magenta, green, violet, red) in the order models are listed, so a model keeps its colour when filters change.

## Writing style
Use mature, technically specific and commercially oriented language. Describe the problem, who it affects, how the solution works and what it is *designed to* deliver. Avoid empty slogans, superlatives (“world-leading”, “unmatched”) and invented proof points: no fictitious customers, logos, testimonials, case studies, awards or metrics.

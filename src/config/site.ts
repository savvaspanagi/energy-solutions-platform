/**
 * Central brand & organisation configuration.
 *
 * Everything that identifies the initiative lives here. Changing the name, tagline,
 * colours, typography, contact details or social links must NOT require editing pages.
 * See docs/branding.md.
 *
 * IMPORTANT: "SAPEL Energy Solutions" is a TEMPORARY working name. The initiative is not
 * (yet) a registered company — do not add legal suffixes such as "Ltd" until it is.
 */
import { deployment } from './deployment';

export type SocialLink = { label: string; href: string; icon: 'linkedin' | 'github' | 'email' | 'web' };

export const site = {
  /** Full display name. */
  name: 'SAPEL Energy Solutions',
  /** Short brand name used in compact layouts (e.g. mobile header). */
  shortName: 'SAPEL',
  /** Whether the name is provisional — shows a discreet "working name" note in the footer. */
  nameIsProvisional: true,
  tagline: 'Engineering a smarter energy future.',
  /** One-paragraph description used on the home page and as the default meta description. */
  description:
    'An independent energy engineering and analytics initiative developing transparent, data-driven tools for power systems and electricity markets — starting with day-ahead price forecasting for the Cyprus electricity market.',
  /** Legal/registration status statement shown in the footer. */
  legalStatus: 'An independent initiative founded by Savvas Panagi and Petros Ellinas. Not yet a registered company.',
  foundedYear: 2026,

  url: deployment.siteUrl,
  basePath: deployment.basePath,
  defaultLocale: 'en',

  /**
   * Logo. `type: 'text-mark'` renders a replaceable SVG monogram + wordmark from `mark`.
   * To use an image logo, set `type: 'image'` and `src` to a file in /public (path without base),
   * e.g. 'brand/logo.svg'.
   */
  logo: {
    type: 'text-mark' as 'text-mark' | 'image',
    mark: 'S',
    src: 'brand/logo.svg',
    alt: 'SAPEL Energy Solutions logo',
  },

  /**
   * Brand colours (hex). Exposed as CSS variables (--brand-*) and used by the Tailwind theme
   * and charts. `primary` should be a deep, trustworthy tone; `accent` an energy highlight.
   */
  colors: {
    primary: '#0b5fff',
    primaryDark: '#5b8cff',
    accent: '#00b39b',
    accentDark: '#2dd4bf',
    energy: '#f59e0b',
    ink: '#0f172a',
  },

  /** Typography. Fonts are self-hosted via @fontsource (no third-party requests). */
  typography: {
    sans: "'Inter Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    mono: "'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, monospace",
  },

  contact: {
    /** PLACEHOLDER — replace with the confirmed public contact address. */
    email: '',
    emailPlaceholder: '[Public contact email to be confirmed]',
    location: 'Cyprus',
    /** Optional response-time / collaboration note. */
    collaborationNote:
      'We welcome conversations with researchers, engineers, market participants and organisations interested in energy analytics and collaboration.',
  },

  /** Social links. Leave href empty to hide a link. */
  social: [
    { label: 'GitHub', href: 'https://github.com/savvaspanagi/energy-solutions-platform', icon: 'github' },
    { label: 'LinkedIn', href: '', icon: 'linkedin' },
  ] as SocialLink[],

  seo: {
    titleTemplate: '%s · SAPEL Energy Solutions',
    defaultTitle: 'SAPEL Energy Solutions — Engineering a smarter energy future',
    keywords: [
      'Cyprus electricity market',
      'day-ahead price forecast',
      'electricity price forecasting',
      'power systems engineering',
      'energy analytics',
      'renewable energy integration',
      'energy storage',
    ],
    /** Default social preview image (path in /public, without base). */
    ogImage: 'brand/og-image.svg',
    twitterHandle: '',
    themeColor: { light: '#ffffff', dark: '#0b1220' },
  },
} as const;

export type SiteConfig = typeof site;

/**
 * Central brand & organisation configuration.
 *
 * Everything that identifies the company lives here. Changing the name, positioning,
 * colours, typography, contact details or social links must NOT require editing pages.
 * See docs/branding.md.
 *
 * IMPORTANT: "SAPEL Energy Solutions" is a TEMPORARY working name and the company has not yet
 * been formally established. Do not add legal suffixes such as "Ltd" until it is registered.
 */
import { deployment } from './deployment';

export type SocialLink = { label: string; href: string; icon: 'linkedin' | 'github' | 'email' | 'web' };

export const site = {
  /** Full display name. */
  name: 'SAPEL Energy Solutions',
  /** Short brand name used in compact layouts and product names. */
  shortName: 'SAPEL',
  /** Whether the name is provisional — shows a discreet note in the footer. */
  nameIsProvisional: true,
  /** Short descriptor shown with the logo and in metadata. */
  descriptor: 'Energy technology & engineering',
  tagline: 'Engineering a smarter energy future.',
  /** Main positioning headline (home page hero). */
  headline: 'Connecting power systems, electricity markets and intelligent technology.',
  /** Supporting statement (home page hero, meta description). */
  description:
    'SAPEL Energy Solutions combines power-system engineering, market optimisation and digital technology to help network operators, asset owners and market participants plan, operate and monetise modern energy systems.',
  /** One-line differentiator used across the site. */
  differentiator: 'We connect the physical operation of electricity networks with the commercial operation of electricity markets.',

  /**
   * Concept notice. While the company is being formed, the website presents its intended
   * service and product portfolio. The notice is shown ONCE, in the footer (and on Contact).
   * Set `conceptNotice.enabled = false` when the company and its offerings are operational.
   */
  conceptNotice: {
    enabled: true,
    text: 'SAPEL Energy Solutions is a working name. This website presents the company’s intended services and products while the business is being established; it is not yet a registered company.',
  },
  foundedYear: 2026,
  founders: ['Savvas Panagi', 'Petros Ellinas'],

  url: deployment.siteUrl,
  basePath: deployment.basePath,
  defaultLocale: 'en',

  /** Umbrella name of the software product family. */
  platformName: 'SAPEL Grid-to-Market Platform',

  /**
   * Logo. `type: 'text-mark'` renders a replaceable SVG mark + wordmark. To use an image logo,
   * set `type: 'image'` and `src` to a file in /public (path without base), e.g. 'brand/logo.svg'.
   */
  logo: {
    type: 'text-mark' as 'text-mark' | 'image',
    src: 'brand/logo.svg',
    alt: 'SAPEL Energy Solutions logo',
  },

  /**
   * Brand colours (hex). Exposed as CSS variables (--brand-*). The identity pairs a deep
   * navy base with two domain colours: teal for the physical grid and amber for markets.
   */
  colors: {
    navy: '#0b1b33',
    primary: '#1f5bd6',
    primaryDark: '#8fb0ff',
    grid: '#0e8577',
    gridDark: '#34c9b4',
    market: '#b86b00',
    marketDark: '#f5b43d',
  },

  /** Typography. Self-hosted via @fontsource (no third-party requests). */
  typography: {
    sans: "'IBM Plex Sans Variable', 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    mono: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  },

  contact: {
    /** PLACEHOLDER — replace with the confirmed public contact address. */
    email: '',
    emailPlaceholder: '[Public contact email to be confirmed]',
    location: 'Nicosia, Cyprus',
    collaborationNote:
      'Tell us about your network, portfolio or project. We will come back with a proposed scope, the data we would need and a realistic delivery plan.',
    enquiryTopics: [
      'Engineering & network studies',
      'Market participation & aggregation',
      'Software & digital solutions',
      'Market insights & forecasting',
      'Partnerships & other enquiries',
    ],
  },

  /** Social links. Leave href empty to hide a link. */
  social: [
    { label: 'LinkedIn', href: '', icon: 'linkedin' },
    { label: 'GitHub', href: 'https://github.com/savvaspanagi/energy-solutions-platform', icon: 'github' },
  ] as SocialLink[],

  seo: {
    titleTemplate: '%s · SAPEL Energy Solutions',
    defaultTitle: 'SAPEL Energy Solutions — Connecting power systems, electricity markets and intelligent technology',
    keywords: [
      'power systems engineering',
      'grid planning software',
      'distribution network digital twin',
      'hosting capacity',
      'energy aggregation',
      'virtual power plant',
      'electricity market optimisation',
      'battery storage optimisation',
      'electricity price forecasting',
      'Cyprus electricity market',
    ],
    /** Default social preview image (path in /public, without base). */
    ogImage: 'brand/og-image.svg',
    twitterHandle: '',
    themeColor: { light: '#ffffff', dark: '#08121f' },
  },
} as const;

export type SiteConfig = typeof site;

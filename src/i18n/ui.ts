/**
 * UI string dictionary. English is the only locale today; to add another language,
 * add a dictionary (e.g. `el`) with the same keys, register the locale in astro.config.mjs
 * and route pages under src/pages/<locale>/. See docs/architecture.md → Internationalisation.
 */
export const languages = { en: 'English' } as const;
export type Locale = keyof typeof languages;
export const defaultLocale: Locale = 'en';

export const ui = {
  en: {
    'nav.skip': 'Skip to main content',
    'nav.menu': 'Menu',
    'nav.close': 'Close menu',
    'theme.toggle': 'Toggle colour theme',
    'theme.light': 'Light',
    'theme.dark': 'Dark',
    'footer.rights': 'All rights reserved.',
    'footer.provisional': 'Working name — final company name and identity to be decided.',
    'common.placeholder': 'To be provided',
    'common.demo': 'Demonstration data',
    'common.download': 'Download',
    'market.unit': 'EUR/MWh',
    'market.timezoneNote': 'Times shown in Cyprus local time (Europe/Nicosia).',
  },
} as const;

export type UIKey = keyof (typeof ui)['en'];

export function t(key: UIKey, locale: Locale = defaultLocale): string {
  return ui[locale][key] ?? ui[defaultLocale][key];
}

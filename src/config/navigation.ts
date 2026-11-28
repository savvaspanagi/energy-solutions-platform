/**
 * Primary navigation. Paths are relative to the site root WITHOUT the base path —
 * always render them through `href()` from src/lib/paths.ts.
 */
import { applications } from './applications';

export interface NavItem {
  label: string;
  href: string;
  children?: { label: string; href: string; description?: string }[];
}

const cyprus = applications.find((a) => a.id === 'cyprus-market')!;

export const mainNav: NavItem[] = [
  { label: 'Home', href: '' },
  { label: 'About Us', href: 'about/' },
  { label: 'Expertise & Solutions', href: 'expertise/' },
  { label: 'Timeline', href: 'timeline/' },
  {
    label: cyprus.shortTitle,
    href: cyprus.href,
    children: cyprus.sections.map((s) => ({ label: s.label, href: s.href, description: s.description })),
  },
  { label: 'Contact', href: 'contact/' },
];

export const footerNav: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'Initiative',
    links: [
      { label: 'About Us', href: 'about/' },
      { label: 'Expertise & Solutions', href: 'expertise/' },
      { label: 'Timeline', href: 'timeline/' },
      { label: 'Contact', href: 'contact/' },
    ],
  },
  {
    title: cyprus.shortTitle,
    links: cyprus.sections.map((s) => ({ label: s.label, href: s.href })),
  },
];

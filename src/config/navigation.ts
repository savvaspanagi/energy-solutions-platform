/**
 * Primary navigation structure. Menu contents for Solutions, Products and Industries are built
 * from the content collections (src/lib/menus.ts), so adding a product or business line updates
 * the navigation automatically. Paths are relative to the site root WITHOUT the base path —
 * always render them through `href()` from src/lib/paths.ts.
 */
import { applications } from './applications';

export type MenuKey = 'solutions' | 'products' | 'industries' | 'insights' | 'company';

export interface NavItem {
  label: string;
  href: string;
  menu?: MenuKey;
}

const cyprus = applications.find((a) => a.id === 'cyprus-market')!;

export const mainNav: NavItem[] = [
  { label: 'Solutions', href: 'solutions/', menu: 'solutions' },
  { label: 'Products', href: 'products/', menu: 'products' },
  { label: 'Industries', href: 'industries/', menu: 'industries' },
  { label: 'Market Insights', href: cyprus.href, menu: 'insights' },
  { label: 'Company', href: 'about/', menu: 'company' },
];

export const headerCta = { label: 'Contact us', href: 'contact/' };

export const companyLinks = [
  { label: 'About us', href: 'about/', description: 'Who we are, how we work and our founding team.' },
  { label: 'Milestones', href: 'timeline/', description: 'The development of the company and its platform.' },
  { label: 'Contact', href: 'contact/', description: 'Discuss a project, partnership or collaboration.' },
];

export const insightsLinks = [{ label: 'Overview', href: cyprus.href, description: cyprus.summary }, ...cyprus.sections.map((s) => ({ label: s.label, href: s.href, description: s.description }))];

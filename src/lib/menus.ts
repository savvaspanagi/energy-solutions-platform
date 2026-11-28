/** Builds navigation menus from content collections (Astro build-time only). */
import { getCollection } from 'astro:content';
import { companyLinks, insightsLinks, type MenuKey } from '@/config/navigation';
import { site } from '@/config/site';

export interface MenuLink {
  label: string;
  href: string;
  description?: string;
  icon?: string;
  tag?: string;
}
export interface Menu {
  title: string;
  intro: string;
  overview: { label: string; href: string };
  links: MenuLink[];
  secondary?: { title: string; links: MenuLink[] };
}

export async function getMenus(): Promise<Record<MenuKey, Menu>> {
  const solutions = (await getCollection('solutions')).sort((a, b) => a.data.order - b.data.order);
  const products = (await getCollection('products')).sort((a, b) => a.data.order - b.data.order);
  const industries = (await getCollection('industries')).sort((a, b) => a.data.order - b.data.order);
  return {
    solutions: {
      title: 'Solutions',
      intro: 'Three integrated business lines connecting network engineering, market operation and software.',
      overview: { label: 'All solutions', href: 'solutions/' },
      links: solutions.map((s) => ({ label: s.data.title, href: `solutions/${s.id}/`, description: s.data.menuDescription, icon: s.data.icon })),
      secondary: { title: 'By customer', links: industries.map((i) => ({ label: i.data.shortTitle, href: `industries/#${i.id}` })) },
    },
    products: {
      title: site.platformName,
      intro: 'Five modules on one data foundation — from network planning to market bidding.',
      overview: { label: 'Platform overview', href: 'products/' },
      links: products.map((p) => ({ label: p.data.name, href: `products/${p.id}/`, description: p.data.menuDescription, icon: p.data.icon, tag: p.data.module })),
    },
    industries: {
      title: 'Industries',
      intro: 'Solutions for the organisations that plan, operate and trade in modern energy systems.',
      overview: { label: 'All industries', href: 'industries/' },
      links: industries.map((i) => ({ label: i.data.shortTitle, href: `industries/#${i.id}`, description: i.data.summary, icon: i.data.icon })),
    },
    insights: {
      title: 'Market Insights',
      intro: 'Public analytics for the Cyprus electricity market, including verified day-ahead price forecasts.',
      overview: { label: 'Cyprus Market platform', href: insightsLinks[0].href },
      links: insightsLinks.slice(1),
    },
    company: {
      title: 'Company',
      intro: site.differentiator,
      overview: { label: 'About us', href: 'about/' },
      links: companyLinks,
    },
  };
}

import { describe, expect, it } from 'vitest';
import { mainNav, companyLinks, insightsLinks, headerCta } from '../src/config/navigation';
import { site } from '../src/config/site';

describe('navigation configuration', () => {
  const all = [...mainNav, ...companyLinks, ...insightsLinks, headerCta];
  it('uses relative, base-path-safe links ending with a slash', () => {
    for (const l of all) {
      expect(l.href.startsWith('/')).toBe(false);
      expect(/^https?:/.test(l.href)).toBe(false);
      expect(l.href === '' || l.href.endsWith('/')).toBe(true);
    }
  });
  it('exposes the five main sections in order', () => {
    expect(mainNav.map((n) => n.label)).toEqual(['Solutions', 'Products', 'Industries', 'Market Insights', 'Company']);
  });
});

describe('brand configuration', () => {
  it('keeps the concept notice enabled while the company is being established', () => {
    expect(site.nameIsProvisional).toBe(true);
    expect(site.conceptNotice.enabled).toBe(true);
    expect(site.name).not.toMatch(/\bLtd\b/i);
  });
});

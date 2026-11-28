import { describe, expect, it } from 'vitest';
import { normaliseBasePath } from '../src/config/deployment';

describe('deployment configuration', () => {
  it('normalises base paths for project sites, custom domains and orgs', () => {
    expect(normaliseBasePath('energy-solutions-platform')).toBe('/energy-solutions-platform/');
    expect(normaliseBasePath('/energy-solutions-platform/')).toBe('/energy-solutions-platform/');
    expect(normaliseBasePath('/')).toBe('/');
    expect(normaliseBasePath('')).toBe('/');
    expect(normaliseBasePath('//new-repo//')).toBe('/new-repo/');
  });
});

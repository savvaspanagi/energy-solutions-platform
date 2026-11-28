/**
 * Content collections. Edit the Markdown files under src/content/ — no page edits needed.
 * See docs/architecture.md → "Content".
 */
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

export const iconNames = [
  'grid', 'market', 'solar', 'battery', 'chart', 'optimise', 'network', 'plug', 'shield', 'layers', 'gauge', 'bolt',
  'building', 'factory', 'coins', 'flow', 'map', 'clock', 'code', 'database', 'search', 'cpu', 'tower', 'users', 'doc', 'check',
] as const;
const icon = z.enum(iconNames);
const titledText = z.object({ title: z.string(), text: z.string() });
const faq = z.array(z.object({ q: z.string(), a: z.string() })).default([]);

const timeline = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/timeline' }),
  schema: z
    .object({
      title: z.string(),
      /** Exact date (YYYY-MM-DD) for completed milestones. */
      date: z.coerce.date().optional(),
      /** Free-text target for planned milestones without a date, e.g. "2027". */
      target: z.string().optional(),
      status: z.enum(['completed', 'in-progress', 'planned']),
      category: z.enum(['initiative', 'website', 'forecasting-platform', 'model-release', 'research', 'publication', 'project', 'company', 'partnership']),
      image: z.string().optional(),
      imageAlt: z.string().optional(),
      link: z.url().optional(),
      linkLabel: z.string().optional(),
      published: z.boolean().default(true),
    })
    .refine((d) => d.status !== 'completed' || d.date, { message: 'completed milestones require a date' }),
});

const founders = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/founders' }),
  schema: z.object({
    name: z.string(),
    order: z.number().default(0),
    photo: z.string().optional(),
    position: z.string().optional(),
    expertise: z.array(z.string()).default([]),
    linkedin: z.url().optional(),
    website: z.url().optional(),
    email: z.email().optional(),
    /** Fields still awaiting founder input (rendered as visible placeholders). */
    pending: z.array(z.string()).default([]),
  }),
});

/** Business lines (Solutions). */
const solutions = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/solutions' }),
  schema: z.object({
    title: z.string(),
    shortTitle: z.string(),
    order: z.number(),
    icon,
    /** Domain colour: grid (physical), market (commercial) or digital (software). */
    domain: z.enum(['grid', 'market', 'digital']),
    headline: z.string(),
    summary: z.string(),
    menuDescription: z.string(),
    challenge: titledText,
    offerings: z.array(z.object({ title: z.string(), text: z.string(), deliverables: z.array(z.string()).default([]), icon })),
    approach: z.array(titledText),
    value: z.array(titledText),
    industries: z.array(z.string()).default([]),
    products: z.array(z.string()).default([]),
    faq,
  }),
});

/** Software products (modules of the platform). */
const products = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/products' }),
  schema: z.object({
    name: z.string(),
    module: z.string(),
    order: z.number(),
    icon,
    domain: z.enum(['grid', 'market', 'digital']),
    mockup: z.enum(['grid', 'ops', 'flex', 'market', 'forecast']),
    tagline: z.string(),
    summary: z.string(),
    menuDescription: z.string(),
    challenge: z.string(),
    capabilities: z.array(z.object({ title: z.string(), text: z.string(), icon })),
    workflow: z.array(titledText),
    integrations: z.array(z.string()).default([]),
    deployment: z.array(z.string()).default([]),
    value: z.array(titledText),
    industries: z.array(z.string()).default([]),
    related: z.array(z.string()).default([]),
    /** Optional live demonstration (internal path without base, or URL). */
    demo: z.object({ label: z.string(), href: z.string() }).optional(),
    faq,
  }),
});

/** Customer segments (Industries). */
const industries = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/industries' }),
  schema: z.object({
    title: z.string(),
    shortTitle: z.string(),
    order: z.number(),
    icon,
    summary: z.string(),
    challenges: z.array(z.string()),
    howWeHelp: z.array(z.string()),
    solutions: z.array(z.string()).default([]),
    products: z.array(z.string()).default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    status: z.enum(['active', 'completed', 'planned']),
    featured: z.boolean().default(false),
    order: z.number().default(0),
    link: z.string().optional(),
    linkLabel: z.string().optional(),
    repository: z.url().optional(),
    tags: z.array(z.string()).default([]),
  }),
});

export const collections = { timeline, founders, solutions, products, industries, projects };

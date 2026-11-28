/**
 * Content collections. Edit the Markdown/YAML files under src/content/ — no page edits needed.
 * See docs/architecture.md → "Content".
 */
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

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
      category: z.enum([
        'initiative',
        'website',
        'forecasting-platform',
        'model-release',
        'research',
        'publication',
        'project',
        'company',
        'partnership',
      ]),
      image: z.string().optional(),
      imageAlt: z.string().optional(),
      link: z.url().optional(),
      linkLabel: z.string().optional(),
      /** Set false to hide an entry without deleting it. */
      published: z.boolean().default(true),
    })
    .refine((d) => d.status !== 'completed' || d.date, { message: 'completed milestones require a date' }),
});

const founders = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/founders' }),
  schema: z.object({
    name: z.string(),
    order: z.number().default(0),
    /** Path under /public (without base), e.g. 'images/founders/savvas.jpg'. Empty → initials avatar. */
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

const expertise = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/expertise' }),
  schema: z.object({
    title: z.string(),
    order: z.number(),
    icon: z.enum(['grid', 'market', 'solar', 'battery', 'chart', 'optimise', 'network']),
    summary: z.string(),
    /**
     * established       — demonstrated capability (requires founder confirmation)
     * active            — currently being developed in a public project
     * research-interest — area of expertise/interest, no public deliverable yet
     * planned           — potential future service
     */
    status: z.enum(['established', 'active', 'research-interest', 'planned']),
    capabilities: z.array(z.string()).default([]),
    relatedProjects: z.array(z.string()).default([]),
    publications: z.array(z.object({ title: z.string(), url: z.url().optional(), year: z.number().optional() })).default([]),
    tools: z.array(z.string()).default([]),
    /** Generate a dedicated detail page at /expertise/<id>/. */
    detailPage: z.boolean().default(true),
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
    /** Internal path (no base) or absolute URL. */
    link: z.string().optional(),
    linkLabel: z.string().optional(),
    repository: z.url().optional(),
    tags: z.array(z.string()).default([]),
  }),
});

export const collections = { timeline, founders, expertise, projects };

import type { CollectionEntry } from 'astro:content';

export const timelineCategories: Record<CollectionEntry<'timeline'>['data']['category'], string> = {
  initiative: 'Initiative',
  website: 'Website',
  'forecasting-platform': 'Forecasting platform',
  'model-release': 'Model release',
  research: 'Research',
  publication: 'Publication',
  project: 'Project',
  company: 'Company',
  partnership: 'Partnership',
};

/** Sort: completed/in-progress by date (newest first), planned entries last. */
export function sortTimeline(entries: CollectionEntry<'timeline'>[]) {
  const rank = { 'in-progress': 0, completed: 0, planned: 1 } as const;
  return [...entries]
    .filter((e) => e.data.published)
    .sort((a, b) => rank[a.data.status] - rank[b.data.status] || (b.data.date?.getTime() ?? 0) - (a.data.date?.getTime() ?? 0));
}

export function formatTimelineDate(e: CollectionEntry<'timeline'>): string {
  if (e.data.date) return e.data.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return e.data.target ?? 'Date to be announced';
}

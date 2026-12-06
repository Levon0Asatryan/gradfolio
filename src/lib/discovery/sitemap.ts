import type { MetadataRoute } from "next";

/** Public pages with no data behind them. The dashboard and every page of the owner need a login. */
export const STATIC_PATHS = [
  "/search",
  "/browse/projects",
  "/browse/people",
  "/privacy",
  "/terms",
] as const;

/** The API's page maximum for discovery lists (`DISCOVERY_PAGE_MAX`). */
export const SITEMAP_PAGE_SIZE = 30;
/** At most this many profiles and this many projects: 10 calls each, far above this project's scale. */
const SITEMAP_MAX_PER_KIND = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

/**
 * Walks a discovery list a page at a time, up to `max` items. It stops at the last page, at an
 * empty page, at a cursor it has already seen (so a misbehaving API cannot loop it) and at the
 * first failure, keeping what it has: a sitemap with fewer entries is better than none, and an
 * API outage must not break the crawler's fetch of the static pages.
 */
export async function collectPages<T>(
  fetchPage: (cursor: string | undefined) => Promise<Page<T>>,
  max: number = SITEMAP_MAX_PER_KIND,
): Promise<T[]> {
  const items: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  while (items.length < max) {
    let page: Page<T>;
    try {
      page = await fetchPage(cursor);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "sitemap_list_failed",
          error: error instanceof Error ? error.name : typeof error,
          code: (error as { code?: unknown } | null)?.code,
        }),
      );
      break;
    }
    if (page.items.length === 0) break;
    items.push(...page.items);
    if (page.nextCursor === null || seen.has(page.nextCursor)) break;
    seen.add(page.nextCursor);
    cursor = page.nextCursor;
  }
  return items.slice(0, max);
}

interface Entry {
  id: string;
  updatedAt?: string;
}

const lastModified = (value: string | undefined): Date | undefined => {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

/**
 * The sitemap entries: the static public pages, then each public profile and each published
 * project the API's public discovery lists return. Those lists hold only public profiles and
 * published projects of public profiles, for everyone; an id that is not a UUID is dropped
 * and a repeated one is kept once, so nothing odd reaches a crawler.
 */
export function sitemapEntries(
  base: URL,
  people: readonly Entry[],
  projects: readonly Entry[],
): MetadataRoute.Sitemap {
  const url = (path: string) => new URL(path, base).href;
  const unique = (entries: readonly Entry[]) => {
    const byId = new Map<string, Entry>();
    for (const entry of entries)
      if (UUID.test(entry.id) && !byId.has(entry.id)) byId.set(entry.id, entry);
    return [...byId.values()];
  };
  return [
    ...STATIC_PATHS.map((path) => ({ url: url(path) })),
    ...unique(people).map(({ id }) => ({ url: url(`/profile/${id}`) })),
    ...unique(projects).map(({ id, updatedAt }) => ({
      url: url(`/projects/${id}`),
      lastModified: lastModified(updatedAt),
    })),
  ];
}

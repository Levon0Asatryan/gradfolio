import type { MetadataRoute } from "next";
import { browsePeople, browseProjects } from "@/lib/api/client";
import { siteUrl } from "@/lib/auth/siteUrl";
import { SITEMAP_PAGE_SIZE, collectPages, sitemapEntries } from "@/lib/discovery/sitemap";

// Read from the API when a crawler asks, never frozen at build time (the build has no API).
export const dynamic = "force-dynamic";

/**
 * `/sitemap.xml`: the public pages, public profiles and published projects. The two lists are the
 * API's public discovery endpoints (`GET /v1/users`, `GET /v1/projects`), called with no token,
 * so private profiles and drafts are not in them for anyone.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl() ?? new URL("http://localhost:3000");
  const [people, projects] = await Promise.all([
    collectPages((cursor) => browsePeople({ limit: SITEMAP_PAGE_SIZE, cursor })),
    collectPages((cursor) => browseProjects({ limit: SITEMAP_PAGE_SIZE, cursor })),
  ]);
  return sitemapEntries(base, people, projects);
}

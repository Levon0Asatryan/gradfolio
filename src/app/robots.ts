import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/auth/siteUrl";

// The sitemap line carries the site's address, read when asked rather than frozen at build time.
export const dynamic = "force-dynamic";

/**
 * A hint, not the guarantee: private and protected pages are kept out of an index by the
 * login redirect and by `noindex` in each page's metadata. This only saves crawlers the trip.
 */
export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    // Absolute, as the protocol asks; omitted when the site's address is not configured.
    ...(base ? { sitemap: new URL("/sitemap.xml", base).href } : {}),
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/auth/",
        "/api/",
        "/account",
        "/teams",
        "/integrations",
        "/settings",
        "/projects/new",
        "/profile/edit",
      ],
    },
  };
}

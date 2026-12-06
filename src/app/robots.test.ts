import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "./robots";

describe("robots.txt", () => {
  it("keeps crawlers out of the auth routes, the API routes and the owner's pages", () => {
    const rules = robots().rules;
    const rule = Array.isArray(rules) ? rules[0] : rules;
    const disallow = ([] as string[]).concat(rule?.disallow ?? []);
    for (const path of ["/auth/", "/api/", "/account", "/teams", "/projects/new"]) {
      expect(disallow).toContain(path);
    }
    // Search and tag pages are public: nothing here blocks them.
    expect(disallow).not.toContain("/search");
    expect(disallow).not.toContain("/tags");
  });

  it("points crawlers at the sitemap, as an absolute URL", () => {
    vi.stubEnv("APP_BASE_URL", "https://gradfolio.example");
    vi.stubEnv("VERCEL_ENV", "");
    expect(robots().sitemap).toBe("https://gradfolio.example/sitemap.xml");
  });

  it("names no sitemap when the site's address is not configured", () => {
    vi.stubEnv("APP_BASE_URL", "");
    vi.stubEnv("VERCEL_ENV", "");
    expect(robots().sitemap).toBeUndefined();
  });
});

afterEach(() => vi.unstubAllEnvs());

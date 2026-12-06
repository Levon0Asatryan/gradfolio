// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const api = vi.hoisted(() => ({ browsePeople: vi.fn(), browseProjects: vi.fn() }));
vi.mock("@/lib/api/client", () => api);

const { default: sitemap } = await import("./sitemap");

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const page = (ids: number[], nextCursor: string | null = null) => ({
  items: ids.map((n) => ({ id: id(n), updatedAt: "2026-11-01T00:00:00Z" })),
  nextCursor,
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_BASE_URL", "https://gradfolio.example");
  vi.stubEnv("VERCEL_ENV", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("sitemap.xml", () => {
  it("serves public profiles and projects from the public discovery lists, paged", async () => {
    api.browsePeople.mockResolvedValueOnce(page([1], "p2")).mockResolvedValueOnce(page([2]));
    api.browseProjects.mockResolvedValue(page([3]));
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        "https://gradfolio.example/browse/projects",
        `https://gradfolio.example/profile/${id(1)}`,
        `https://gradfolio.example/profile/${id(2)}`,
        `https://gradfolio.example/projects/${id(3)}`,
      ]),
    );
    expect(api.browsePeople).toHaveBeenNthCalledWith(2, { limit: 30, cursor: "p2" });
  });

  it("still serves the static pages when the API is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    api.browsePeople.mockRejectedValue(new Error("down"));
    api.browseProjects.mockRejectedValue(new Error("down"));
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toEqual([
      "https://gradfolio.example/search",
      "https://gradfolio.example/browse/projects",
      "https://gradfolio.example/browse/people",
      "https://gradfolio.example/privacy",
      "https://gradfolio.example/terms",
    ]);
  });

  it("is read when asked, not frozen at build time", async () => {
    const mod = await import("./sitemap");
    expect(mod.dynamic).toBe("force-dynamic");
  });
});

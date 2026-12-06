import { afterEach, describe, expect, it, vi } from "vitest";
import { STATIC_PATHS, collectPages, sitemapEntries } from "./sitemap";

afterEach(() => vi.restoreAllMocks());

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const base = new URL("https://gradfolio.example");

/** A list of `total` items served `size` at a time, with opaque cursors. */
const list = (total: number, size: number) =>
  vi.fn(async (cursor: string | undefined) => {
    const start = cursor ? Number(cursor.replace("c", "")) : 0;
    const items = Array.from({ length: Math.min(size, total - start) }, (_, i) => start + i);
    const next = start + size;
    return { items, nextCursor: next < total ? `c${next}` : null };
  });

describe("collectPages", () => {
  it("follows the cursor to the last page", async () => {
    const fetchPage = list(25, 10);
    expect(await collectPages(fetchPage, 100)).toHaveLength(25);
    expect(fetchPage).toHaveBeenCalledTimes(3);
    expect(fetchPage.mock.calls.map(([c]) => c)).toEqual([undefined, "c10", "c20"]);
  });

  it("stops at the cap and asks for no page beyond it", async () => {
    const fetchPage = list(1000, 30);
    expect(await collectPages(fetchPage, 60)).toHaveLength(60);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("stops when the API hands back a cursor it already gave", async () => {
    const fetchPage = vi.fn(async () => ({ items: [1], nextCursor: "same" }));
    expect(await collectPages(fetchPage, 100)).toEqual([1, 1]);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("stops at an empty page", async () => {
    const fetchPage = vi.fn(async () => ({ items: [], nextCursor: "next" }));
    expect(await collectPages(fetchPage)).toEqual([]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it("keeps the pages it has when one fails, and logs only the error class and code", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [1, 2], nextCursor: "c2" })
      .mockImplementationOnce(async () => {
        throw Object.assign(new Error("secret detail"), { code: "RATE_LIMITED" });
      });
    expect(await collectPages(fetchPage, 100)).toEqual([1, 2]);
    const logged = log.mock.calls.flat().join(" ");
    expect(logged).toContain("RATE_LIMITED");
    expect(logged).not.toContain("secret detail");
  });

  it("returns nothing, without throwing, when the first call fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(
      await collectPages(async () => {
        throw new Error("down");
      }),
    ).toEqual([]);
  });
});

describe("sitemapEntries", () => {
  it("lists the static public pages, the profiles and the projects as absolute URLs", () => {
    const entries = sitemapEntries(
      base,
      [{ id: id(1) }],
      [{ id: id(2), updatedAt: "2026-11-30T10:00:00.000Z" }],
    );
    expect(entries.map((e) => e.url)).toEqual([
      "https://gradfolio.example/search",
      "https://gradfolio.example/browse/projects",
      "https://gradfolio.example/browse/people",
      "https://gradfolio.example/privacy",
      "https://gradfolio.example/terms",
      `https://gradfolio.example/profile/${id(1)}`,
      `https://gradfolio.example/projects/${id(2)}`,
    ]);
    expect(entries[6]?.lastModified).toEqual(new Date("2026-11-30T10:00:00.000Z"));
  });

  it("never lists a page that needs a login", () => {
    const urls = sitemapEntries(base, [], []).map((e) => new URL(e.url).pathname);
    for (const path of ["/", "/account", "/teams", "/integrations", "/projects/new", "/settings"]) {
      expect(urls).not.toContain(path);
    }
    expect(STATIC_PATHS).not.toContain("/");
  });

  it("drops an id that is not a UUID, so no odd path reaches a crawler", () => {
    const entries = sitemapEntries(base, [{ id: "../account" }, { id: "x y" }, { id: id(1) }], []);
    expect(entries.filter((e) => e.url.includes("/profile/"))).toHaveLength(1);
  });

  it("lists a repeated id once and ignores an unreadable date", () => {
    const entries = sitemapEntries(
      base,
      [{ id: id(1) }, { id: id(1) }],
      [
        { id: id(2), updatedAt: "not a date" },
        { id: id(2), updatedAt: "2026-01-01T00:00:00Z" },
      ],
    );
    expect(entries.filter((e) => e.url.includes("/profile/"))).toHaveLength(1);
    const projects = entries.filter((e) => e.url.includes("/projects/"));
    expect(projects).toHaveLength(1);
    expect(projects[0]?.lastModified).toBeUndefined();
  });
});

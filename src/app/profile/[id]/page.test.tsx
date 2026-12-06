// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PROFILE } from "@/testing/fixtures";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
const api = vi.hoisted(() => ({ getProfile: vi.fn() }));
vi.mock("@/lib/api/client", () => {
  class ApiError extends Error {
    constructor(
      readonly status: number,
      readonly code: string,
      message: string,
    ) {
      super(message);
    }
  }
  return { ApiError, getProfile: api.getProfile };
});
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const { default: ProfilePage, generateMetadata } = await import("./page");
const { ApiError } = await import("@/lib/api/client");
const { ProfileView } = await import("@/components/profile/ProfileView");
const { ProfileError } = await import("@/components/profile/ProfileError");

const page = () => ProfilePage({ params: Promise.resolve({ id: PROFILE.id }) });

beforeEach(() => vi.resetAllMocks());

describe("/profile/[id]", () => {
  it("renders the API's profile", async () => {
    api.getProfile.mockResolvedValue(PROFILE);
    const el = await page();
    expect(el.type).toBe(ProfileView);
    expect(el.props.profile).toBe(PROFILE);
    expect(api.getProfile).toHaveBeenCalledWith(PROFILE.id);
  });

  it("answers 404 for an unknown or private profile", async () => {
    api.getProfile.mockRejectedValue(new ApiError(404, "NOT_FOUND", "no such profile"));
    await expect(page()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it.each(["DATABASE_UNAVAILABLE", "API_UNREACHABLE", "UNAUTHENTICATED", "RATE_LIMITED"])(
    "shows %s as an error, never as an empty profile",
    async (code) => {
      api.getProfile.mockRejectedValue(new ApiError(503, code, "x"));
      const el = await page();
      expect(el.type).toBe(ProfileError);
      expect(el.props.code).toBe(code);
    },
  );

  it("does not swallow a bug", async () => {
    api.getProfile.mockRejectedValue(new TypeError("boom"));
    await expect(page()).rejects.toThrow("boom");
  });

  describe("share metadata (F-3)", () => {
    const meta = () => generateMetadata({ params: Promise.resolve({ id: PROFILE.id }) });

    it("titles a public profile with the person's name and gives it a canonical link", async () => {
      api.getProfile.mockResolvedValue({ ...PROFILE, name: "Ani Petrosyan", isPublic: true });
      const m = await meta();
      expect(m.title).toBe("Ani Petrosyan");
      expect(m.alternates?.canonical).toBe(`/profile/${PROFILE.id}`);
      expect(m.openGraph).toMatchObject({ title: "Ani Petrosyan", url: `/profile/${PROFILE.id}` });
    });

    it("names no one when the profile is missing or private to others", async () => {
      api.getProfile.mockRejectedValue(new ApiError(404, "NOT_FOUND", "no such profile"));
      expect(await meta()).toEqual({ title: "Profile", robots: { index: false } });
    });

    it("keeps the owner's own private profile out of indexes and previews", async () => {
      api.getProfile.mockResolvedValue({ ...PROFILE, isPublic: false, isOwner: true });
      const m = await meta();
      expect(m.robots).toEqual({ index: false });
      expect(m.openGraph).toBeUndefined();
      expect(m.alternates).toBeUndefined();
    });
  });
});

// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { projectDetail } from "@/testing/fixtures";

// The tab titles of these pages follow the `language` cookie, like every other page's.
const cookie = vi.hoisted(() => ({ language: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "language" && cookie.language ? { value: cookie.language } : undefined,
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
  redirect: vi.fn(),
  unstable_rethrow: vi.fn(),
}));
vi.mock("@/lib/auth0", () => ({ auth0: { getSession: async () => null } }));
const api = vi.hoisted(() => ({ getProject: vi.fn(), getProfile: vi.fn() }));
vi.mock("@/lib/api/client", () => {
  class ApiError extends Error {}
  return { ApiError, getProject: api.getProject, getProfile: api.getProfile };
});

const { ApiError } = await import("@/lib/api/client");
const account = await import("./account/page");
const settings = await import("./settings/page");
const projects = await import("./projects/(list)/page");
const profile = await import("./profile/[id]/page");
const project = await import("./projects/[id]/page");

const titles = async () => ({
  account: (await account.generateMetadata()).title,
  settings: (await settings.generateMetadata()).title,
  projects: (await projects.generateMetadata()).title,
  profile: (await profile.generateMetadata({ params: Promise.resolve({ id: "u1" }) })).title,
  project: (await project.generateMetadata({ params: Promise.resolve({ id: "p1" }) })).title,
});

beforeEach(() => {
  cookie.language = undefined;
  api.getProject.mockResolvedValue(projectDetail({ title: "EcoRoute" }));
  // An unreadable profile names no one, so its tab shows the localized fallback title.
  api.getProfile.mockRejectedValue(new ApiError(404, "NOT_FOUND", "gone"));
});

describe("tab titles follow the language", () => {
  it.each([
    [
      undefined,
      {
        account: "My Account",
        settings: "Settings",
        projects: "Projects",
        profile: "Profile",
        project: "EcoRoute – Project",
      },
    ],
    [
      "ru",
      {
        account: "Мой аккаунт",
        settings: "Настройки",
        projects: "Проекты",
        profile: "Профиль",
        project: "EcoRoute – Проект",
      },
    ],
    [
      "am",
      {
        account: "Իմ հաշիվը",
        settings: "Կարգավորումներ",
        projects: "Նախագծեր",
        profile: "Պրոֆիլ",
        project: "EcoRoute – Նախագիծ",
      },
    ],
  ])("language %s", async (language, expected) => {
    cookie.language = language;
    expect(await titles()).toEqual(expected);
  });

  it("describes the settings page in the language too", async () => {
    cookie.language = "ru";
    expect((await settings.generateMetadata()).description).toBe(
      "Язык, тема и внешний вид Gradfolio.",
    );
  });
});

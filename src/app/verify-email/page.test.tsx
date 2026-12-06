import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderInApp } from "@/testing/render";

const sdk = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/lib/auth0", () => ({ auth0: sdk }));
const nav = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect ${to}`);
  }),
}));
vi.mock("next/navigation", () => nav);

const { default: VerifyEmailPage } = await import("./page");

beforeEach(() => vi.clearAllMocks());

describe("/verify-email (GF-QA-016)", () => {
  it("shows the prompt to an unconfirmed email/password sign-up", async () => {
    sdk.getSession.mockResolvedValue({
      user: { sub: "auth0|1", email: "ani@example.test", email_verified: false },
    });
    renderInApp(await VerifyEmailPage());
    expect(
      screen.getByRole("heading", { level: 1, name: "Confirm your email address" }),
    ).toBeVisible();
  });

  it("sends anyone else home: confirmed, social, or signed out", async () => {
    for (const session of [
      { user: { sub: "auth0|1", email_verified: true } },
      { user: { sub: "github|2", email_verified: false } },
      null,
    ]) {
      sdk.getSession.mockResolvedValue(session);
      await expect(VerifyEmailPage()).rejects.toThrow("redirect /");
    }
  });
});

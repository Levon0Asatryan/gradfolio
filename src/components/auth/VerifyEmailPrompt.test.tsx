import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderInApp } from "@/testing/render";
import { en } from "@/data/locales/en";
import { ru } from "@/data/locales/ru";
import { am } from "@/data/locales/am";
import { VerifyEmailPrompt } from "./VerifyEmailPrompt";

afterEach(() => vi.unstubAllGlobals());

const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers });

describe("verify-email prompt (GF-QA-016)", () => {
  it.each([
    ["en", en],
    ["ru", ru],
    ["am", am],
  ] as const)(
    "names the address, signs in again to continue, and offers sign-out in %s",
    (language, t) => {
      renderInApp(<VerifyEmailPrompt email="ani@example.test" />, language);
      expect(screen.getByRole("heading", { level: 1, name: t.verifyEmail.title })).toBeVisible();
      expect(screen.getByText(/ani@example\.test/)).toBeVisible();
      // A fresh sign-in reads the confirmed address; Auth0's own session makes it one click.
      expect(screen.getByRole("link", { name: t.verifyEmail.continue })).toHaveAttribute(
        "href",
        "/auth/login?returnTo=%2F",
      );
      expect(screen.getByRole("link", { name: t.verifyEmail.signOut })).toHaveAttribute(
        "href",
        "/auth/logout",
      );
    },
  );

  it("does without the address when the session has none", () => {
    renderInApp(<VerifyEmailPrompt email={null} />);
    expect(screen.getByText(en.verifyEmail.bodyNoAddress)).toBeVisible();
  });

  it("Resend posts to the same-origin route and says it was sent", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(202, { queued: true }));
    vi.stubGlobal("fetch", fetchMock);
    renderInApp(<VerifyEmailPrompt email="ani@example.test" />);
    fireEvent.click(screen.getByRole("button", { name: en.verifyEmail.resend }));
    expect(await screen.findByText(en.verifyEmail.resendSent)).toBeVisible();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/me/verification-email",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it.each([
    [
      "already confirmed",
      409,
      { code: "EMAIL_ALREADY_VERIFIED" },
      en.verifyEmail.resendAlreadyVerified,
    ],
    [
      "rate limit, no wait",
      429,
      { code: "RATE_LIMITED", retryAfter: null },
      en.verifyEmail.resendLimited,
    ],
    [
      "rate limit, with wait",
      429,
      { code: "RATE_LIMITED", retryAfter: 42 },
      en.verifyEmail.resendLimitedAfter.replace("{seconds}", "42"),
    ],
    ["unavailable", 503, { code: "INTEGRATION_UNAVAILABLE" }, en.verifyEmail.resendUnavailable],
    [
      "not applicable",
      409,
      { code: "VERIFICATION_NOT_APPLICABLE" },
      en.verifyEmail.resendUnavailable,
    ],
  ])("Resend: %s", async (_name, status, body, message) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(status, body)));
    renderInApp(<VerifyEmailPrompt email={null} />);
    fireEvent.click(screen.getByRole("button", { name: en.verifyEmail.resend }));
    expect(await screen.findByText(message)).toBeVisible();
  });

  it("Resend: a network failure is the unavailable message, and the button comes back", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    renderInApp(<VerifyEmailPrompt email={null} />);
    fireEvent.click(screen.getByRole("button", { name: en.verifyEmail.resend }));
    expect(await screen.findByText(en.verifyEmail.resendUnavailable)).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: en.verifyEmail.resend })).toBeEnabled(),
    );
  });

  it("Resend is disabled while a request is in flight (one click, one request)", async () => {
    let finish: (r: Response) => void = () => {};
    const fetchMock = vi.fn().mockReturnValue(new Promise<Response>((r) => (finish = r)));
    vi.stubGlobal("fetch", fetchMock);
    renderInApp(<VerifyEmailPrompt email={null} />);
    fireEvent.click(screen.getByRole("button", { name: en.verifyEmail.resend }));
    const busy = screen.getByRole("button", { name: en.verifyEmail.resending });
    expect(busy).toBeDisabled();
    finish(reply(202, { queued: true }));
    expect(await screen.findByText(en.verifyEmail.resendSent)).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["ru", ru],
    ["am", am],
  ] as const)("Resend speaks %s", async (language, t) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(202, { queued: true })));
    renderInApp(<VerifyEmailPrompt email={null} />, language);
    fireEvent.click(screen.getByRole("button", { name: t.verifyEmail.resend }));
    expect(await screen.findByText(t.verifyEmail.resendSent)).toBeVisible();
  });
});

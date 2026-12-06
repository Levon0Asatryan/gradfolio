// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ resendVerificationEmail: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/api/client", () => {
  class ApiError extends Error {
    constructor(
      readonly status: number,
      readonly code: string,
      message: string,
      readonly details?: unknown,
      readonly retryAfter?: number,
    ) {
      super(message);
    }
  }
  return { ApiError, resendVerificationEmail: api.resendVerificationEmail };
});

const { POST } = await import("./route");
const { ApiError } = await import("@/lib/api/client");

const call = (origin: string | null = "https://app.example") =>
  POST(
    new NextRequest("https://app.example/api/me/verification-email", {
      method: "POST",
      headers: origin ? { origin } : {},
    }),
  );

beforeEach(() => vi.resetAllMocks());

describe("POST /api/me/verification-email", () => {
  it("asks the API and answers 202 { queued }, uncached", async () => {
    api.resendVerificationEmail.mockResolvedValue({ queued: true });
    const response = await call();
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ queued: true });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("refuses a request that is not from this site, before any API call", async () => {
    for (const origin of ["https://evil.example", null]) {
      expect((await call(origin)).status).toBe(403);
    }
    expect(api.resendVerificationEmail).not.toHaveBeenCalled();
  });

  it.each([
    [409, "EMAIL_ALREADY_VERIFIED"],
    [409, "VERIFICATION_NOT_APPLICABLE"],
    [503, "INTEGRATION_UNAVAILABLE"],
  ])("passes %s %s through as its code, never the message", async (status, code) => {
    api.resendVerificationEmail.mockRejectedValue(new ApiError(status, code, "user a@b.test"));
    const response = await call();
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ code });
  });

  it("passes a 429 with its wait, in the body and in Retry-After", async () => {
    api.resendVerificationEmail.mockRejectedValue(
      new ApiError(429, "RATE_LIMITED", "x", undefined, 37),
    );
    const response = await call();
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("37");
    expect(await response.json()).toEqual({ code: "RATE_LIMITED", retryAfter: 37 });
  });

  it("a 429 without Retry-After has no wait", async () => {
    api.resendVerificationEmail.mockRejectedValue(new ApiError(429, "RATE_LIMITED", "x"));
    const response = await call();
    expect(response.headers.get("retry-after")).toBeNull();
    expect(await response.json()).toEqual({ code: "RATE_LIMITED", retryAfter: null });
  });
});

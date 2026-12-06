// @vitest-environment node
import { NextRequest, NextResponse } from "next/server";
import { AccessTokenError, AccessTokenErrorCode, OAuth2Error } from "@auth0/nextjs-auth0/errors";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({
  middleware: vi.fn(),
  getSession: vi.fn(),
  getAccessToken: vi.fn(),
}));
vi.mock("@/lib/auth0", () => ({ auth0: sdk }));

const { proxy, config } = await import("./proxy");

const ORIGIN = "https://gradfolio.test";
const request = (path: string, init?: { method: string }) =>
  new NextRequest(new URL(path, ORIGIN), init);
const sdkResponse = () => NextResponse.next({ headers: { "x-from-sdk": "1" } });

beforeEach(() => {
  sdk.middleware.mockImplementation(() => Promise.resolve(sdkResponse()));
  sdk.getSession.mockResolvedValue(null);
  sdk.getAccessToken.mockResolvedValue({ token: "t" });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("proxy", () => {
  it("hands /auth/* to the SDK untouched", async () => {
    const res = await proxy(request("/auth/login"));
    expect(res.headers.get("x-from-sdk")).toBe("1");
    expect(sdk.getSession).not.toHaveBeenCalled();
  });

  it("serves a public page without a session", async () => {
    const res = await proxy(request("/profile/u_001"));
    expect(res.headers.get("x-from-sdk")).toBe("1");
    expect(res.headers.get("location")).toBeNull();
  });

  it("sends a signed-out visitor to a local prompt with the original destination", async () => {
    const res = await proxy(request("/projects/new?draft=1"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("returnTo")).toBe("/projects/new?draft=1");
  });

  it("serves a protected page to a signed-in user, keeping the SDK's cookies", async () => {
    sdk.getSession.mockResolvedValue({ user: { sub: "google-oauth2|1" } });
    const res = await proxy(request("/"));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-from-sdk")).toBe("1");
  });

  it("fails closed: a protected page answers 503 when the session cannot be checked", async () => {
    sdk.getSession.mockRejectedValue(new TypeError("cookie decrypt failed"));
    const res = await proxy(request("/account"));
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("30");
    const body = await res.text();
    expect(body).not.toMatch(/decrypt/);
    // In every UI language: the proxy cannot know which one the user chose.
    expect(body).toContain("Sign-in is temporarily unavailable");
    expect(body).toContain("Вход временно недоступен");
    expect(body).toContain("Մուտքը ժամանակավորապես անհասանելի է");
  });

  it("fails closed when the SDK itself throws on a protected page", async () => {
    sdk.middleware.mockRejectedValue(new Error("boom"));
    const res = await proxy(request("/integrations"));
    expect(res.status).toBe(503);
  });

  it("still serves a public page when the SDK throws, and logs it without detail", async () => {
    sdk.middleware.mockRejectedValue(new Error("secret detail"));
    const res = await proxy(request("/search"));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(console.error).toHaveBeenCalledWith("proxy: session check failed", {
      path: "/search",
      error: "Error",
    });
  });
});

describe("proxy renews an expired access token", () => {
  // A server component cannot set cookies, so the SDK's refresh there is not persisted
  // ("Failed to persist the updated token set"). The proxy's response can carry the cookie.
  it("on a protected page, writing the new token set to the response the page is served with", async () => {
    sdk.getSession.mockResolvedValue({ user: { sub: "google-oauth2|1" } });
    const req = request("/projects");
    const res = await proxy(req);
    expect(sdk.getAccessToken).toHaveBeenCalledTimes(1);
    expect(sdk.getAccessToken.mock.calls[0]?.[0]).toBe(req);
    expect(sdk.getAccessToken.mock.calls[0]?.[1]).toBe(res);
  });

  it("on a public page too: a profile reads the API with the session when there is one", async () => {
    const req = request("/projects/5c1d9a3e-aaaa-4bbb-8ccc-ddddeeeeffff");
    const res = await proxy(req);
    expect(sdk.getAccessToken.mock.calls[0]?.[1]).toBe(res);
  });

  it("not for /auth/*, whose routes are the SDK's own", async () => {
    await proxy(request("/auth/callback"));
    expect(sdk.getAccessToken).not.toHaveBeenCalled();
  });

  // As the SDK builds them (shapes run against the real SDK in refreshFailure.test.ts).
  const refreshFailed = (code: string) =>
    new AccessTokenError(
      AccessTokenErrorCode.FAILED_TO_REFRESH_TOKEN,
      "refresh failed",
      new OAuth2Error({ code, message: "" }),
    );

  it("a protected page whose token cannot be renewed is sent to the prompt, not served", async () => {
    sdk.getSession.mockResolvedValue({ user: { sub: "google-oauth2|1" } });
    sdk.getAccessToken.mockRejectedValue(refreshFailed("invalid_grant"));
    const res = await proxy(request("/projects?sort=oldest"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("returnTo")).toBe("/projects?sort=oldest");
  });

  it("Auth0 down for a moment is 'try again', not the sign-in prompt (GF-QA-004)", async () => {
    sdk.getSession.mockResolvedValue({ user: { sub: "google-oauth2|1" } });
    sdk.getAccessToken.mockRejectedValue(refreshFailed("unknown_error"));
    const res = await proxy(request("/projects"));
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("30");
    expect(await res.text()).toContain("temporarily unavailable");
  });

  it("an unexpected renewal failure on a protected page fails closed (503)", async () => {
    sdk.getSession.mockResolvedValue({ user: { sub: "google-oauth2|1" } });
    sdk.getAccessToken.mockRejectedValue(new TypeError("boom"));
    const res = await proxy(request("/projects"));
    expect(res.status).toBe(503);
  });

  it("a public page is still served when renewal fails: it asks for the token itself", async () => {
    sdk.getAccessToken.mockRejectedValue(
      new AccessTokenError(AccessTokenErrorCode.FAILED_TO_REFRESH_TOKEN, "revoked"),
    );
    const res = await proxy(request("/search"));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-from-sdk")).toBe("1");
  });
});

describe("proxy, unconfirmed email (GF-QA-016)", () => {
  const unconfirmed = { user: { sub: "auth0|1", email_verified: false } };

  it("sends an unconfirmed email/password sign-up to /verify-email from any page", async () => {
    sdk.getSession.mockResolvedValue(unconfirmed);
    for (const path of ["/", "/projects/new", "/search?q=iot", "/account"]) {
      const res = await proxy(request(path));
      expect(res.status).toBe(307);
      expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/verify-email");
    }
    expect(sdk.getAccessToken).not.toHaveBeenCalled();
  });

  it("refuses its same-origin API routes with a code, never the data", async () => {
    sdk.getSession.mockResolvedValue(unconfirmed);
    const res = await proxy(request("/api/notifications/unread-count"));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ code: "EMAIL_NOT_VERIFIED" });
  });

  it("lets it POST the resend route, and only that route and method", async () => {
    sdk.getSession.mockResolvedValue(unconfirmed);
    const post = await proxy(request("/api/me/verification-email", { method: "POST" }));
    expect(post.status).toBe(200);
    expect(post.headers.get("x-from-sdk")).toBe("1");
    const refused: [string, string][] = [
      ["/api/me/verification-email", "GET"],
      ["/api/account", "POST"],
      ["/api/me/verification-email/x", "POST"],
    ];
    for (const [path, method] of refused) {
      const res = await proxy(request(path, { method }));
      expect(res.status).toBe(403);
    }
  });

  it("serves /verify-email itself, and static files", async () => {
    sdk.getSession.mockResolvedValue(unconfirmed);
    expect((await proxy(request("/verify-email"))).headers.get("x-from-sdk")).toBe("1");
    expect((await proxy(request("/brand/logo.svg"))).headers.get("x-from-sdk")).toBe("1");
  });

  it("lets a social login through even when the provider says unverified", async () => {
    sdk.getSession.mockResolvedValue({ user: { sub: "github|2", email_verified: false } });
    const res = await proxy(request("/projects"));
    expect(res.headers.get("x-from-sdk")).toBe("1");
  });

  it("lets a confirmed address through", async () => {
    sdk.getSession.mockResolvedValue({ user: { sub: "auth0|1", email_verified: true } });
    const res = await proxy(request("/projects"));
    expect(res.headers.get("x-from-sdk")).toBe("1");
  });
});

describe("proxy matcher", () => {
  const re = new RegExp(`^${config.matcher[0]}$`);
  it("skips /fonts/* (public static files) and keeps pages", () => {
    expect(re.test("/fonts/nunito-variable.woff2")).toBe(false);
    expect(re.test("/profile/u_001")).toBe(true);
    expect(re.test("/auth/login")).toBe(true);
  });
});

describe("logout landing", () => {
  it("pins the SDK return destination to public Explore, preserving the session cookie", async () => {
    const req = new NextRequest(
      `${ORIGIN}/auth/logout?returnTo=https://evil.test&federated=false`,
      { headers: { cookie: "session=test" } },
    );
    const response = await proxy(req);
    const forwarded = sdk.middleware.mock.calls[0]?.[0] as NextRequest;
    expect(forwarded.nextUrl.pathname).toBe("/auth/logout");
    expect(forwarded.nextUrl.searchParams.get("returnTo")).toBe(`${ORIGIN}/`);
    expect(forwarded.nextUrl.searchParams.get("federated")).toBe("false");
    expect(forwarded.headers.get("cookie")).toBe("session=test");
    expect(response.cookies.get("gradfolio_logout_landing")?.value).toBe("1");
  });
  it("lands on Explore after the SDK clears the session, and consumes the hint", async () => {
    const res = await proxy(
      new NextRequest(`${ORIGIN}/`, { headers: { cookie: "gradfolio_logout_landing=1" } }),
    );
    expect(res.headers.get("location")).toBe(`${ORIGIN}/search`);
    expect(res.cookies.get("gradfolio_logout_landing")?.value).toBe("");
  });
  it("a landing hint never grants access to a personal page", async () => {
    const res = await proxy(
      new NextRequest(`${ORIGIN}/account`, { headers: { cookie: "gradfolio_logout_landing=1" } }),
    );
    expect(new URL(res.headers.get("location")!).pathname).toBe("/sign-in");
  });
  it("does not redirect a still-authenticated session based on a landing hint", async () => {
    sdk.getSession.mockResolvedValue({ user: { sub: "google-oauth2|1" } });
    const res = await proxy(
      new NextRequest(`${ORIGIN}/`, { headers: { cookie: "gradfolio_logout_landing=1" } }),
    );
    expect(res.headers.get("x-from-sdk")).toBe("1");
    expect(res.headers.has("location")).toBe(false);
  });
  it("keeps the sign-in prompt public instead of looping back to itself", async () => {
    const res = await proxy(request("/sign-in?returnTo=/account"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });
});

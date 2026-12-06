// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { Auth0Client } from "@auth0/nextjs-auth0/server";
import { generateSessionCookie } from "@auth0/nextjs-auth0/testing";
import { AccessTokenError, AccessTokenErrorCode } from "@auth0/nextjs-auth0/errors";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { needsSignIn } from "./refreshFailure";

/**
 * The real SDK against a local stand-in for Auth0, over real HTTP: the errors this table maps
 * are the ones a refresh really produces, not hand-built copies (CLAUDE.md, external signals).
 */
const SECRET = "a".repeat(64);
let server: Server;
let origin = "";
let tokenAnswer: { status: number; body: string; type?: string } = { status: 503, body: "" };

beforeAll(async () => {
  server = createServer((req, res) => {
    if (req.url?.startsWith("/.well-known/openid-configuration")) {
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          issuer: `${origin}/`,
          authorization_endpoint: `${origin}/authorize`,
          token_endpoint: `${origin}/oauth/token`,
          jwks_uri: `${origin}/.well-known/jwks.json`,
          end_session_endpoint: `${origin}/oidc/logout`,
        }),
      );
      return;
    }
    if (req.url === "/oauth/token") {
      res.statusCode = tokenAnswer.status;
      if (tokenAnswer.type) res.setHeader("content-type", tokenAnswer.type);
      res.end(tokenAnswer.body);
      return;
    }
    res.statusCode = 404;
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
  origin = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

/** A session whose access token has expired, so getAccessToken refreshes it. */
async function refreshError(): Promise<unknown> {
  const client = new Auth0Client({
    domain: origin,
    clientId: "client",
    clientSecret: "secret",
    secret: SECRET,
    appBaseUrl: "http://localhost:3000",
    allowInsecureRequests: true,
  });
  const value = await generateSessionCookie(
    {
      user: { sub: "auth0|1" },
      tokenSet: {
        accessToken: "old",
        refreshToken: "refresh",
        expiresAt: Math.floor(Date.now() / 1000) - 60,
      },
      internal: { sid: "s", createdAt: Math.floor(Date.now() / 1000) },
    },
    { secret: SECRET },
  );
  const cookie = `__session=${value}`;
  const req = new NextRequest("http://localhost:3000/projects", { headers: { cookie } });
  try {
    await client.getAccessToken(req, NextResponse.next());
  } catch (error) {
    return error;
  }
  throw new Error("the refresh did not fail");
}

describe("needsSignIn, on the SDK's real refresh errors", () => {
  it("Auth0 answering 503 is temporary: not a sign-in (GF-QA-004)", async () => {
    tokenAnswer = { status: 503, body: "Service Unavailable" };
    const error = await refreshError();
    expect(error).toBeInstanceOf(AccessTokenError);
    expect(needsSignIn(error)).toBe(false);
  });

  it("a 503 with a JSON body (temporarily_unavailable) is temporary too", async () => {
    tokenAnswer = {
      status: 503,
      body: JSON.stringify({ error: "temporarily_unavailable" }),
      type: "application/json",
    };
    expect(needsSignIn(await refreshError())).toBe(false);
  });

  it("a revoked refresh token (400 invalid_grant) means sign in again", async () => {
    tokenAnswer = {
      status: 400,
      body: JSON.stringify({ error: "invalid_grant", error_description: "Unknown or invalid" }),
      type: "application/json",
    };
    const error = await refreshError();
    expect((error as AccessTokenError).code).toBe(AccessTokenErrorCode.FAILED_TO_REFRESH_TOKEN);
    expect(needsSignIn(error)).toBe(true);
  });

  it("no refresh token, or no session, means sign in again; other errors do not", () => {
    expect(
      needsSignIn(new AccessTokenError(AccessTokenErrorCode.MISSING_REFRESH_TOKEN, "none")),
    ).toBe(true);
    expect(needsSignIn(new AccessTokenError(AccessTokenErrorCode.MISSING_SESSION, "none"))).toBe(
      true,
    );
    expect(needsSignIn(new TypeError("fetch failed"))).toBe(false);
  });
});

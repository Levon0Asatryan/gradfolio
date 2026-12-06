import { AccessTokenError, AccessTokenErrorCode } from "@auth0/nextjs-auth0/errors";

/**
 * OAuth error codes with which Auth0 refuses a refresh token for good (RFC 6749 §5.2): the
 * session cannot be renewed, so the user signs in again. Anything else (a 5xx without a body,
 * `temporarily_unavailable`, a network error) is Auth0 being unavailable for a moment.
 */
const FINAL = new Set([
  "invalid_grant",
  "invalid_client",
  "unauthorized_client",
  "unsupported_grant_type",
  "invalid_scope",
  "invalid_request",
  "access_denied",
]);

/**
 * Whether a failed token renewal means "sign in again" rather than "try again later"
 * (GF-QA-004: a 503 from Auth0 sent the user to the sign-in prompt). Shapes checked against
 * the real SDK in `refreshFailure.test.ts`.
 */
export function needsSignIn(error: unknown): boolean {
  if (!(error instanceof AccessTokenError)) return false;
  // No session, no refresh token: nothing to retry.
  if (error.code !== AccessTokenErrorCode.FAILED_TO_REFRESH_TOKEN) return true;
  const code = (error.cause as { code?: unknown } | undefined)?.code;
  return typeof code === "string" && FINAL.has(code);
}

/**
 * "Change password" for email/password accounts (NEW-3): Auth0's own reset email, requested
 * from the server. Nothing here logs or returns the address, the response body or Auth0's
 * wording: the caller learns only that the request was sent or that it was not.
 */

/** Auth0's name for the database of email/password users; the connection the reset is for. */
export const AUTH0_DB_CONNECTION = "Username-Password-Authentication";

/** Only Auth0's own database users (`auth0|…`) have a password here; a social login has none. */
export const hasPassword = (sub: unknown): sub is string =>
  typeof sub === "string" && sub.startsWith("auth0|");

/**
 * Asks Auth0 to email a reset link (`POST /dbconnections/change_password`). Resolves true when
 * Auth0 answered 2xx. Auth0 answers the same for an unknown address, so a 2xx proves nothing
 * about the account and nothing about it is returned.
 */
export async function requestPasswordResetEmail(
  { domain, clientId }: { domain: string; clientId: string },
  email: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const response = await fetchImpl(`https://${domain}/dbconnections/change_password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: clientId, email, connection: AUTH0_DB_CONNECTION }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error(JSON.stringify({ event: "password_reset_refused", status: response.status }));
    }
    return response.ok;
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "password_reset_unreachable",
        error: error instanceof Error ? error.name : typeof error,
      }),
    );
    return false;
  }
}

export interface Limit {
  /** Requests allowed in the window. */
  max: number;
  windowMs: number;
}

/** One request a minute, five an hour, per account. */
export const PASSWORD_RESET_LIMITS: readonly Limit[] = [
  { max: 1, windowMs: 60_000 },
  { max: 5, windowMs: 3_600_000 },
];

const MAX_KEYS = 5_000;

/**
 * A sliding-window limiter held in memory. On serverless each instance has its own, so this is
 * a brake on a stuck button or a script, not a guarantee; Auth0 rate-limits the endpoint too.
 * Returns 0 when the request is allowed (and counts it), else the seconds to wait.
 */
export function createLimiter(limits: readonly Limit[], now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  const longest = Math.max(...limits.map((l) => l.windowMs));
  return function take(key: string): number {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((at) => t - at < longest);
    for (const { max, windowMs } of limits) {
      const inWindow = recent.filter((at) => t - at < windowMs);
      if (inWindow.length >= max) {
        const oldest = inWindow[inWindow.length - max] ?? t;
        return Math.max(1, Math.ceil((oldest + windowMs - t) / 1000));
      }
    }
    recent.push(t);
    hits.delete(key);
    hits.set(key, recent);
    if (hits.size > MAX_KEYS) {
      for (const k of hits.keys()) {
        hits.delete(k);
        if (hits.size <= MAX_KEYS) break;
      }
    }
    return 0;
  };
}

import type { NextRequest } from "next/server";
import { ApiError, resendVerificationEmail } from "@/lib/api/client";
import { failure, json } from "@/lib/notifications/http";

/**
 * "Resend email" on `/verify-email`. The browser calls this same-origin route; the access token
 * stays on the server and goes to the API, which decides (unconfirmed `auth0|` login, 1 a minute,
 * 5 a day). The browser sees only `{ queued }` or `{ code }` (+ `retryAfter` on a 429), never the
 * API's message, and the address is neither read nor logged here.
 *
 * Same-origin only: a browser sends `Origin` on a POST, and anything else is refused (CSRF on top
 * of the session cookie's SameSite=Lax).
 */
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return json({ code: "FORBIDDEN" }, 403);
  }
  try {
    return json(await resendVerificationEmail(), 202);
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      const response = json({ code: error.code, retryAfter: error.retryAfter ?? null }, 429);
      if (error.retryAfter) response.headers.set("Retry-After", String(error.retryAfter));
      return response;
    }
    return failure(error);
  }
}

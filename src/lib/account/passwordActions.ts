"use server";

import { auth0 } from "@/lib/auth0";
import { auth0ConnectSettings } from "@/lib/auth/auth0Settings";
import {
  PASSWORD_RESET_LIMITS,
  createLimiter,
  hasPassword,
  requestPasswordResetEmail,
} from "./changePassword";

export type PasswordChangeResult =
  { ok: true } | { ok: false; code: "UNAUTHENTICATED" | "NOT_ALLOWED" | "RATE_LIMITED" | "FAILED" };

const take = createLimiter(PASSWORD_RESET_LIMITS);

/**
 * Emails the signed-in user a password reset link. A public endpoint like every server action,
 * and it takes no argument at all: the address and the account come from the Auth0 session, so
 * nobody can ask for a reset of someone else's address through it. Only email/password accounts
 * (`auth0|`) get one. The result carries a code and nothing else: no address, no Auth0 text.
 */
export async function requestPasswordChangeAction(): Promise<PasswordChangeResult> {
  const session = await auth0.getSession();
  if (!session) return { ok: false, code: "UNAUTHENTICATED" };
  const { sub, email } = session.user;
  if (!hasPassword(sub)) return { ok: false, code: "NOT_ALLOWED" };
  if (typeof email !== "string" || email === "") return { ok: false, code: "FAILED" };

  const settings = auth0ConnectSettings(process.env, { needSecret: false });
  if (!settings.ok) {
    console.error(
      JSON.stringify({ event: "password_reset_not_configured", unusable: settings.unusable }),
    );
    return { ok: false, code: "FAILED" };
  }

  if (take(sub) > 0) return { ok: false, code: "RATE_LIMITED" };

  const sent = await requestPasswordResetEmail(settings, email);
  return sent ? { ok: true } : { ok: false, code: "FAILED" };
}

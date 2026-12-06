/**
 * Whether a session belongs to an email/password sign-up whose address is not confirmed
 * (GF-QA-016). Only Auth0's own database users (`auth0|…`) are held back: a social login
 * (Google, GitHub, LinkedIn) arrives with the provider's word for the address, and a missing
 * `email_verified` claim is not a "no".
 */
export function needsEmailVerification(user: { sub?: unknown; email_verified?: unknown }): boolean {
  return (
    user.email_verified === false && typeof user.sub === "string" && user.sub.startsWith("auth0|")
  );
}

/** Where an unconfirmed sign-up is sent; the one page it may open. */
export const VERIFY_EMAIL_PATH = "/verify-email";

/** The one same-origin API route an unconfirmed sign-up may call: "Resend email" on that page. */
export const RESEND_VERIFICATION_API_PATH = "/api/me/verification-email";

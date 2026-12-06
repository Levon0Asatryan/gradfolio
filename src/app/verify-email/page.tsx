import { redirect } from "next/navigation";
import { VerifyEmailPrompt } from "@/components/auth/VerifyEmailPrompt";
import { auth0 } from "@/lib/auth0";
import { needsEmailVerification } from "@/lib/auth/emailVerification";

/**
 * The one page an unconfirmed email/password sign-up may open (the proxy sends it here,
 * GF-QA-016). Anyone else has nothing to confirm and goes home.
 */
export default async function VerifyEmailPage() {
  const session = await auth0.getSession();
  if (!session || !needsEmailVerification(session.user)) redirect("/");
  const email = typeof session.user.email === "string" ? session.user.email : null;
  return <VerifyEmailPrompt email={email} />;
}

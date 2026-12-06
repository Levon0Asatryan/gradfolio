import { AccountSummary, type AccountResult } from "@/components/account/AccountSummary";
import type { Metadata } from "next";
import { ApiError, getMe, getMyProfile } from "@/lib/api/client";
import { hasPassword } from "@/lib/account/changePassword";
import { auth0 } from "@/lib/auth0";
import { requestDictionary } from "@/lib/requestDictionary";

export async function generateMetadata(): Promise<Metadata> {
  const t = await requestDictionary();
  return { title: t.account.title };
}

/**
 * The signed-in user's account (`GET /v1/me`, which creates it on the first
 * call) and the settings kept on their profile (`GET /v1/me/profile`). Login is
 * required (proxy.ts).
 */
export default async function AccountPage() {
  let result: AccountResult;
  try {
    // In order: the first GET /v1/me creates the account, and the profile 404s before it exists.
    const me = await getMe();
    const profile = await getMyProfile();
    const session = await auth0.getSession();
    result = {
      me,
      settings: { isPublic: profile.isPublic, contactEmail: profile.contactEmail },
      canChangePassword: hasPassword(session?.user.sub),
    };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    result = { errorCode: error.code };
  }
  return <AccountSummary result={result} />;
}

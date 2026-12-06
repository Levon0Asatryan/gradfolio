import { NextRequest, NextResponse } from "next/server";
import { auth0 } from "@/lib/auth0";
import {
  RESEND_VERIFICATION_API_PATH,
  VERIFY_EMAIL_PATH,
  needsEmailVerification,
} from "@/lib/auth/emailVerification";
import { needsSignIn } from "@/lib/auth/refreshFailure";
import { isProtectedPath } from "@/lib/auth/routePolicy";

/**
 * Runs before every page (Next 16 `proxy`, formerly `middleware`).
 *
 * - The Auth0 SDK mounts `/auth/*` and rolls the session cookie.
 * - A protected page without a session opens a local sign-in prompt first.
 * - **Fails closed** (tracker 2.11): if the session cannot be checked, a
 *   protected page answers 503 instead of being served. Public pages still
 *   render (they need no session), and the error is logged either way.
 */
/** en / ru / am, one per line. */
const UNAVAILABLE_MESSAGE = [
  "Sign-in is temporarily unavailable. Please try again.",
  "Вход временно недоступен. Попробуйте ещё раз.",
  "Մուտքը ժամանակավորապես անհասանելի է։ Խնդրում ենք կրկին փորձել։",
].join("\n");

/** Images, icons and the manifest from `public/`: the verify-email page draws them too. */
const STATIC_FILE = /\.(?:png|jpe?g|gif|webp|svg|ico|webmanifest)$/i;

/**
 * An email/password sign-up that has not confirmed its address opens nothing but
 * `/verify-email` (GF-QA-016): pages go there, the same-origin API routes answer 403. Nothing
 * is read with its token meanwhile, so no account is created for an address nobody confirmed.
 */
function holdUnconfirmed(request: NextRequest): NextResponse | undefined {
  const { pathname } = request.nextUrl;
  if (pathname === VERIFY_EMAIL_PATH || STATIC_FILE.test(pathname)) return undefined;
  // The one API route that exists for this state: asking for the confirmation email again.
  if (pathname === RESEND_VERIFICATION_API_PATH && request.method === "POST") return undefined;
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ code: "EMAIL_NOT_VERIFIED" }, { status: 403 });
  }
  return NextResponse.redirect(new URL(VERIFY_EMAIL_PATH, request.nextUrl.origin));
}

// Navigation hint only: it never authorizes access or replaces the SDK session.
const LOGOUT_LANDING_COOKIE = "gradfolio_logout_landing";

/**
 * Renew an expired access token here, where the new session cookie can be written.
 *
 * A server component cannot set cookies. When one asks the SDK for a token that has expired,
 * the SDK refreshes it, fails to save the new token set ("Failed to persist the updated token
 * set") and the next request refreshes again with the same refresh token. With refresh-token
 * rotation the second use is refused and the user is signed out. Here the response can carry
 * the cookie, and Next hands it to the page being rendered in the same request.
 *
 * A session whose token cannot be renewed (revoked or lost refresh token) is no longer a
 * session. On a protected page that is a redirect to login, never a normal render
 * (`"reauthenticate"`). Any other failure, Auth0 answering 503 included, is thrown, so the
 * caller fails closed with "temporarily unavailable" (503) and the session survives for the
 * retry (GF-QA-004). On a public page nothing is lost by carrying on: the page asks for the
 * token itself.
 */
async function refreshExpiredToken(
  request: NextRequest,
  response: NextResponse,
  protectedPath: boolean,
): Promise<"ok" | "reauthenticate"> {
  try {
    await auth0.getAccessToken(request, response);
    return "ok";
  } catch (error) {
    if (!protectedPath) return "ok";
    if (needsSignIn(error)) return "reauthenticate";
    throw error;
  }
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/auth/")) {
    if (pathname === "/auth/logout") {
      // The SDK needs an absolute logout URL. Never accept a caller's external returnTo.
      const logoutUrl = request.nextUrl.clone();
      logoutUrl.searchParams.set("returnTo", new URL("/", request.url).href);
      const response = await auth0.middleware(
        new NextRequest(logoutUrl, { headers: request.headers }),
      );
      // Reuse the already allowed root logout URL. On return, the app chooses Explore.
      response.cookies.set(LOGOUT_LANDING_COOKIE, "1", {
        httpOnly: true,
        sameSite: "lax",
        secure: request.nextUrl.protocol === "https:",
        path: "/",
        maxAge: 120,
      });
      return response;
    }
    // The SDK's own routes: errors here are the SDK's to answer.
    return auth0.middleware(request);
  }

  const protectedPath = isProtectedPath(pathname);
  try {
    const authResponse = await auth0.middleware(request);
    const session = await auth0.getSession(request);
    if (session && needsEmailVerification(session.user)) {
      const held = holdUnconfirmed(request);
      if (held) return held;
    }
    if (!protectedPath) {
      await refreshExpiredToken(request, authResponse, false);
      return authResponse;
    }

    const toSignInPrompt = () => {
      const login = new URL("/sign-in", request.nextUrl.origin);
      login.searchParams.set("returnTo", `${pathname}${search}`);
      return NextResponse.redirect(login);
    };
    if (!session && pathname === "/" && request.cookies.get(LOGOUT_LANDING_COOKIE)?.value === "1") {
      const response = NextResponse.redirect(new URL("/search", request.url));
      response.cookies.delete(LOGOUT_LANDING_COOKIE);
      return response;
    }
    if (!session) return toSignInPrompt();
    if ((await refreshExpiredToken(request, authResponse, true)) === "reauthenticate") {
      return toSignInPrompt();
    }
    return authResponse;
  } catch (error) {
    console.error("proxy: session check failed", {
      path: pathname,
      error: error instanceof Error ? error.name : typeof error,
    });
    if (!protectedPath) return NextResponse.next();
    // The proxy cannot see the chosen language (it lives in the browser), so
    // the message comes in all three.
    return new NextResponse(UNAVAILABLE_MESSAGE, {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "30" },
    });
  }
}

export const config = {
  matcher: [
    /*
     * Every path except Next's static files and image optimizer, the
     * metadata files, and the public fonts (Auth0 fetches them cross-origin).
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|fonts/).*)",
  ],
};

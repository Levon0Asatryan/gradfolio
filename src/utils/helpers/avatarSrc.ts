/**
 * Auth0 gives every email/password sign-up a generated picture: the initials of the name at
 * sign-up, either directly (`cdn.auth0.com/avatars/le.png`) or as the fallback behind a
 * Gravatar URL (`s.gravatar.com/avatar/<hash>?d=<that URL>`). After a rename it keeps the old
 * initials, so it is dropped and the Avatar shows the initials of the current name (D-2).
 * Trade-off: a real Gravatar behind such a URL is dropped too, until the person sets a photo.
 */
const isAuth0Initials = (url: URL): boolean =>
  url.hostname === "cdn.auth0.com" && url.pathname.startsWith("/avatars/");

export function isGeneratedAvatar(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (isAuth0Initials(parsed)) return true;
    if (!/(^|\.)gravatar\.com$/.test(parsed.hostname)) return false;
    const fallback = parsed.searchParams.get("d") ?? parsed.searchParams.get("default");
    return fallback !== null && isAuth0Initials(new URL(fallback));
  } catch {
    return false;
  }
}

/** The picture to show, or undefined (so the Avatar falls back to initials) for Auth0's generated one. */
export function avatarSrc(url: string | null | undefined): string | undefined {
  return url && !isGeneratedAvatar(url) ? url : undefined;
}

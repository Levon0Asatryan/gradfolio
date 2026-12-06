import { generateSessionCookie } from "@auth0/nextjs-auth0/testing";
import { expect, test, type Page } from "@playwright/test";

/**
 * "Resend email" on /verify-email (NEW-1), through the real proxy: an unconfirmed `auth0|`
 * session is refused every other /api route (GF-QA-016) but may POST the resend route, and the
 * token reaches the API (the stub) from the server only.
 */
const BASE = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${process.env.E2E_PORT ?? 3100}`;
const STUB = `http://127.0.0.1:${process.env.E2E_API_PORT ?? 3199}`;
const SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

let n = 0;
async function signIn(page: Page, scenario: string) {
  const token = `${scenario}-${Date.now()}-${(n += 1)}`;
  const now = Math.floor(Date.now() / 1000);
  const value = await generateSessionCookie(
    {
      user: { sub: "auth0|e2e", name: "Ani", email: "ani@example.com", email_verified: false },
      tokenSet: { accessToken: token, expiresAt: now + 3600 },
      internal: { sid: "e2e-sid", createdAt: now },
    },
    { secret: SECRET },
  );
  await page.context().addCookies([{ name: "__session", value, url: BASE }]);
  return token;
}

test.describe("verify-email resend", () => {
  test("Resend email reaches the API with the session token and says it was sent", async ({
    page,
    request,
  }) => {
    const token = await signIn(page, "e2e-ver");
    await page.goto("/verify-email");
    await page.getByRole("button", { name: "Resend email" }).click();
    await expect(page.getByText("Sent. Check your inbox")).toBeVisible();
    const all = (await (await request.get(`${STUB}/__requests`)).json()) as Array<{
      method?: string;
      path: string;
      headers: { authorization?: string };
    }>;
    expect(
      all
        .filter((r) => r.headers.authorization === `Bearer ${token}`)
        .map((r) => `${r.method} ${r.path}`),
    ).toEqual(["POST /v1/me/verification-email"]);
  });

  test("a rate limit shows its wait", async ({ page }) => {
    await signIn(page, "e2e-verlimit");
    await page.goto("/verify-email");
    await page.getByRole("button", { name: "Resend email" }).click();
    await expect(page.getByText("Try again in 42 s")).toBeVisible();
  });
});

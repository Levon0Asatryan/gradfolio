import { expect, test } from "@playwright/test";

/**
 * F-1: an unknown project or profile must answer HTTP 404, not a 200 that shows the
 * not-found screen (a soft 404 search engines index). A `loading.tsx` beside the page starts
 * streaming before `notFound()` runs, which locks the status at 200.
 */
const UNKNOWN = "00000000-0000-4000-8000-000000000404";

for (const path of [
  "/no-such-page",
  `/projects/${UNKNOWN}`,
  "/projects/not-a-uuid",
  `/profile/${UNKNOWN}`,
  "/profile/not-a-uuid",
]) {
  test(`${path} answers 404`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
  });
}

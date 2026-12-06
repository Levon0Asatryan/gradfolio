import { expect, test } from "@playwright/test";

/**
 * F-4: switching to dark on /settings must repaint the page at once: the body background
 * and the browser's `color-scheme` (scrollbars, form controls) follow the mode, no reload.
 */
test("the toggle repaints the body and the colour scheme without a reload", async ({ page }) => {
  await page.goto("/settings");
  const read = () =>
    page.evaluate(() => ({
      bg: getComputedStyle(document.body).backgroundColor,
      scheme: getComputedStyle(document.documentElement).colorScheme,
    }));
  const light = await read();
  await page.getByRole("button", { name: "Dark" }).click();
  await expect.poll(async () => (await read()).bg).not.toBe(light.bg);
  const dark = await read();
  expect(dark.scheme).toBe("dark");
  expect(light.scheme).not.toBe("dark");
});

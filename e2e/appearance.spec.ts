import { expect, test } from "@playwright/test";

/** Feinschliff der Oberfläche (#2): Klon-Popover, Bewegung, Farbe der Browserleiste */

test("Klon-Popover zeigt die HTTPS-Adresse ganz", async ({ page }) => {
  await page.goto("/acme/showcase");
  await page.getByRole("button", { name: "Clone" }).click();
  const https = page.getByRole("textbox", { name: "HTTPS" });
  await expect(https).toHaveValue(/\/acme\/showcase\.git$/);
  const fits = await https.evaluate((input: HTMLInputElement) => input.scrollWidth <= input.clientWidth);
  expect(fits).toBe(true);
});

test("Klon-Popover ragt auf dem Telefon nicht über den Rand", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/acme/showcase");
  await page.getByRole("button", { name: "Clone" }).click();
  const popover = page.getByRole("dialog");
  await expect(popover).toBeVisible();
  const box = await popover.boundingBox();
  expect(box?.x).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`Skeletons beim Laden, reducedMotion ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/acme/showcase");
    // Server-Funktionen beim Wechsel ohne Neuladen verzögern, damit der Ladezustand stehen bleibt
    await page.route("**/_serverFn/**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.getByRole("link", { name: /^Releases\b/ }).click();
    const skeleton = page.locator('[aria-busy="true"] > div[aria-hidden="true"]').first();
    await expect(skeleton).toBeAttached();
    const animation = await skeleton.evaluate((element) => getComputedStyle(element).animationName);
    expect(animation === "none").toBe(reducedMotion === "reduce");
  });
}

test("Farbe der Browserleiste folgt Theme und Modus", async ({ page, context }) => {
  await page.goto("/");
  const colors = () =>
    page
      .locator('meta[name="theme-color"]')
      .evaluateAll((metas) => metas.map((meta) => [meta.getAttribute("content"), meta.getAttribute("media")]));
  expect(await colors()).toEqual([
    ["#fafafa", "(prefers-color-scheme: light)"],
    ["#0f0f11", "(prefers-color-scheme: dark)"],
  ]);
  await context.addCookies([{ name: "verzweigt-mode", value: "dark", url: page.url() }]);
  await page.reload();
  expect(await colors()).toEqual([["#0f0f11", null]]);
});

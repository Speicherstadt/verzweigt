import { expect, type Page, test } from "@playwright/test";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { OPERATIONS } from "./seed-operations.ts";
import { QUEUE } from "./seed-queue.ts";

/**
 * Inbox über alle Repos (/pulls) gegen acme/review-queue (e2e/seed-queue.ts, nur gelesen): dort ist das Review von
 * alice für einen Pull Request angefordert. Andere Tests legen weitere Pull Requests an; geprüft wird deshalb, was
 * die Testdaten sicher enthalten.
 */

const row = (page: Page, title: string) =>
  page.getByRole("listitem").filter({ has: page.getByRole("link", { name: title, exact: true }) });

const owners = (page: Page) => page.getByRole("navigation", { name: "Owner" });

test("ohne Anmeldung führt die Inbox zur Anmeldung", async ({ page }) => {
  await page.goto("/pulls");
  await expect(page.locator("#user_name")).toBeVisible();
});

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  test("zeigt die Pull Requests mit angefordertem Review, mit Repo und Stand", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pull requests" }).click();
    await expect(page).toHaveURL(/\/pulls$/);
    await expect(page.getByRole("link", { name: "Review requested" })).toHaveAttribute("aria-current", "page");
    const waiting = row(page, QUEUE.waiting);
    await expect(waiting.getByRole("link", { name: `${SEED.org}/${QUEUE.repo}` })).toBeVisible();
    await expect(waiting.getByText("Your review is requested")).toBeVisible();
    await expect(waiting.getByText("Checks running")).toBeVisible();
    // Dort hat alice zugestimmt, ohne dass ihr Review angefordert war
    await expect(row(page, QUEUE.ready)).toHaveCount(0);
  });

  test("Besitzer und Schnellfilter stehen in der Adresse", async ({ page }) => {
    await page.goto("/pulls");
    await owners(page).getByRole("link", { name: SEED.org, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`owner=${SEED.org}`));
    await expect(row(page, QUEUE.waiting)).toBeVisible();

    await page.goto(`/pulls?owner=${OPERATIONS.org}`);
    await expect(owners(page).getByRole("link", { name: OPERATIONS.org })).toHaveAttribute("aria-current", "page");
    await expect(page.getByText("Nothing waits here")).toBeVisible();

    await page.goto(`/pulls?owner=${SEED.org}&filter=waiting`);
    await expect(page.getByRole("button", { name: /^Waiting for me/ })).toHaveAttribute("aria-pressed", "true");
    await expect(row(page, QUEUE.waiting)).toBeVisible();
    await page.getByRole("button", { name: /^Broken/ }).click();
    await expect(page).toHaveURL(/filter=broken/);
    await expect(row(page, QUEUE.waiting)).toHaveCount(0);
  });

  test("ein unbekannter Besitzer ist nicht gefunden", async ({ page }) => {
    await page.goto("/pulls?owner=nobody-by-this-name");
    await expect(page.getByText("Not found")).toBeVisible();
  });

  test("mit j, k und Enter ohne Maus bedienbar, ? zeigt die Kürzel", async ({ page }) => {
    // Alle offenen in acme: mehr als eine Zeile, welche zuerst kommt, hängt von anderen Tests ab
    await page.goto(`/pulls?group=all&owner=${SEED.org}`);
    await page.waitForLoadState("networkidle");
    const links = page.locator("[data-row-link]");
    await expect(links.nth(1)).toBeVisible();
    const focused = () => page.evaluate(() => document.activeElement?.textContent ?? "");

    await page.keyboard.press("j");
    await expect(links.nth(0)).toBeFocused();
    await page.keyboard.press("j");
    await expect(links.nth(1)).toBeFocused();
    await page.keyboard.press("k");
    await expect(links.nth(0)).toBeFocused();

    await page.keyboard.press("?");
    const help = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(help.getByText("Open it in Forgejo")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(help).toHaveCount(0);

    await page.keyboard.press("j");
    const chosen = await focused();
    expect(chosen).not.toBe("");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/pulls\/\d+$/);
    await expect(page.getByRole("heading", { name: chosen })).toBeVisible();
  });

  test("o öffnet den gewählten Pull Request in Forgejo", async ({ page }) => {
    await page.goto(`/pulls?owner=${SEED.org}`);
    await expect(row(page, QUEUE.waiting)).toBeVisible();
    await page.waitForLoadState("networkidle");
    const verzweigt = new URL(page.url()).origin;
    await page.keyboard.press("j");
    const first = page.locator("[data-row-link]").first();
    await expect(first).toBeFocused();
    // Die Pfade der Pull Requests sind in Verzweigt und Forgejo gleich (src/lib/forgejo-links.ts)
    const path = (await first.getAttribute("href")) ?? "";
    await page.keyboard.press("o");
    await page.waitForURL((url) => url.origin !== verzweigt && url.pathname === path);
  });
});

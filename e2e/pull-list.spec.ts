import { expect, type Page, test } from "@playwright/test";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { PULLS } from "./seed-pulls.ts";
import { QUEUE } from "./seed-queue.ts";

/**
 * Liste der Pull Requests mit Prüfungen, Konflikt, Entwurf und Reviews je Zeile und den Schnellfiltern, gegen
 * acme/review-queue (e2e/seed-queue.ts, nur gelesen) und den Konflikt in acme/showcase (e2e/seed-pulls.ts).
 */

const QUEUE_PULLS = `/${SEED.org}/${QUEUE.repo}/pulls`;
const ALL = [
  QUEUE.ready,
  QUEUE.readyNoChecks,
  QUEUE.failing,
  QUEUE.conflict,
  QUEUE.draft,
  QUEUE.waiting,
  QUEUE.changes,
];

const row = (page: Page, title: string) =>
  page.getByRole("listitem").filter({ has: page.getByRole("link", { name: title, exact: true }) });

/** Titel der sichtbaren Zeilen, sortiert */
async function titles(page: Page): Promise<string[]> {
  const names = await page.getByRole("link").allTextContents();
  return names.filter((name) => (ALL as readonly string[]).includes(name)).sort();
}

test.describe("ohne Anmeldung", () => {
  test("jede Zeile zeigt Prüfungen, Konflikt, Entwurf, Review und Größe", async ({ page }) => {
    await page.goto(QUEUE_PULLS);
    await expect(row(page, QUEUE.ready).getByText("Checks passed")).toBeVisible();
    await expect(row(page, QUEUE.ready).getByText("Approved", { exact: true })).toBeVisible();
    await expect(row(page, QUEUE.ready).getByText("1 file")).toBeVisible();
    await expect(row(page, QUEUE.failing).getByText("Checks failed")).toBeVisible();
    await expect(row(page, QUEUE.conflict).getByText("Conflict", { exact: true })).toBeVisible();
    await expect(row(page, QUEUE.draft).getByText("Draft", { exact: true })).toBeVisible();
    await expect(row(page, QUEUE.draft).getByRole("img", { name: "Draft" })).toBeVisible();
    await expect(row(page, QUEUE.waiting).getByText("Checks running")).toBeVisible();
    await expect(row(page, QUEUE.changes).getByText("Changes requested")).toBeVisible();
    await expect(row(page, QUEUE.readyNoChecks).getByText(/^Checks/)).toHaveCount(0);
    // „Wartet auf mich“ gibt es nur angemeldet
    await expect(page.getByRole("button", { name: /Waiting for me/ })).toHaveCount(0);
  });

  test("„bereit“ und „kaputt“ filtern die Seite und stehen in der Adresse", async ({ page }) => {
    await page.goto(QUEUE_PULLS);
    await expect(page.getByText("Quick filters only look at the pull requests on this page.")).toBeVisible();
    await page.getByRole("button", { name: /^Ready/ }).click();
    await expect(page).toHaveURL(/filter=ready/);
    await expect(page.getByRole("button", { name: /^Ready/ })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => titles(page)).toEqual([QUEUE.ready, QUEUE.readyNoChecks].sort());

    await page.getByRole("button", { name: /^Broken/ }).click();
    await expect(page).toHaveURL(/filter=broken/);
    await expect.poll(() => titles(page)).toEqual([QUEUE.failing, QUEUE.conflict].sort());

    await page.getByRole("button", { name: /^All/ }).click();
    await expect(page).not.toHaveURL(/filter=/);
    await expect.poll(() => titles(page)).toEqual([...ALL].sort());
  });

  test("der Konflikt der Testdaten in showcase ist kaputt, nicht bereit", async ({ page }) => {
    // Mit Suche, weil andere Tests in showcase Pull Requests anlegen; die Suche lädt über die Issue-Liste
    const search = `q=${encodeURIComponent(PULLS.conflict.title)}`;
    await page.goto(`/${SEED.org}/${SEED.repo}/pulls?${search}&filter=broken`);
    await expect(row(page, PULLS.conflict.title).getByText("Conflict", { exact: true })).toBeVisible();
    await page.goto(`/${SEED.org}/${SEED.repo}/pulls?${search}&filter=ready`);
    await expect(page.getByText("No pull request on this page matches")).toBeVisible();
  });

  test("geschlossene Pull Requests ohne Schnellfilter", async ({ page }) => {
    const search = `q=${encodeURIComponent(PULLS.merged.title)}`;
    await page.goto(`/${SEED.org}/${SEED.repo}/pulls?${search}&state=closed&filter=broken`);
    await expect(row(page, PULLS.merged.title).getByRole("img", { name: "Merged" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Broken/ })).toHaveCount(0);
  });
});

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  test("„wartet auf mich“ zeigt die Pull Requests mit angefragtem Review", async ({ page }) => {
    await page.goto(QUEUE_PULLS);
    await expect(row(page, QUEUE.waiting).getByText("Your review is requested")).toBeVisible();
    await page.getByRole("button", { name: /Waiting for me/ }).click();
    await expect(page).toHaveURL(/filter=waiting/);
    await expect.poll(() => titles(page)).toEqual([QUEUE.waiting]);
  });
});

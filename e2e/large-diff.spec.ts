import { expect, type Page, test } from "@playwright/test";
import { api } from "./api.ts";
import { SEED } from "./seed.ts";
import { datasetLine, LARGE } from "./seed-large.ts";

/** Große Diffs (e2e/seed-large.ts): Patches nachladen, in Stücken zeichnen, erzeugte Dateien eingeklappt, über 8 MB */

const REPO = `/${SEED.org}/${LARGE.repo}`;
const admin = api();

// Die Ansicht nennt auch ihre Scroll-Container nach der Datei; gemeint ist der Abschnitt der Datei
const file = (page: Page, name: string) => page.locator(`section[aria-label="${name}"]`);
const toggle = (page: Page, name: string) => file(page, name).getByRole("button", { name: /(Expand|Collapse) file/ });

test("a pull request with a 50,000-line file loads without its patch", async ({ page }) => {
  const response = await page.goto(`${REPO}/pulls/${LARGE.huge.number}/files`);
  const html = (await response?.text()) ?? "";
  // Die erste Antwort (SSR mit den Daten der Abfrage) nennt die Datei, aber keine ihrer Zeilen
  expect(html).toContain(LARGE.dataset);
  expect(html).not.toContain(datasetLine(0));
  expect(html).not.toContain(datasetLine(LARGE.lines - 1));
  await expect(page.getByText("4 files changed")).toBeVisible();
  await expect(file(page, LARGE.dataset).getByText(`+${LARGE.lines}`)).toBeVisible();
  await expect(toggle(page, LARGE.dataset)).toHaveAttribute("aria-expanded", "false");
  // Gewöhnliche kleine Dateien bleiben aufgeklappt und kommen mit
  await expect(toggle(page, LARGE.source)).toHaveAttribute("aria-expanded", "true");
  await expect(file(page, LARGE.source).getByText("console.log(version);")).toBeVisible();
});

test("an expanded large file shows its first lines and the rest on demand", async ({ page }) => {
  await page.goto(`${REPO}/pulls/${LARGE.huge.number}/files`);
  await toggle(page, LARGE.dataset).click();
  const dataset = file(page, LARGE.dataset);
  await expect(dataset.getByText(datasetLine(0), { exact: true })).toBeVisible();
  await expect(dataset.getByText("1,000 of 50,000 lines shown")).toBeVisible();
  await expect(dataset.getByText(datasetLine(999), { exact: true })).toBeAttached();
  await expect(dataset.getByText(datasetLine(1000), { exact: true })).toHaveCount(0);
  await dataset.getByRole("button", { name: "Show more lines" }).click();
  await expect(dataset.getByText("2,000 of 50,000 lines shown")).toBeVisible();
  await expect(dataset.getByText(datasetLine(1999), { exact: true })).toBeAttached();
});

test("lockfiles and files marked linguist-generated start collapsed", async ({ page }) => {
  await page.goto(`${REPO}/pulls/${LARGE.huge.number}/files`);
  for (const name of [LARGE.lockfile, LARGE.generated]) {
    await expect(toggle(page, name)).toHaveAttribute("aria-expanded", "false");
    await expect(file(page, name).getByText("generated", { exact: true })).toBeVisible();
  }
  await expect(file(page, LARGE.source).getByText("generated", { exact: true })).toHaveCount(0);
  await toggle(page, LARGE.lockfile).click();
  await expect(file(page, LARGE.lockfile).getByText('"lockfileVersion": 3,')).toBeVisible();
});

test("a pull request diff over 8 MB lists its files and loads each on expand", async ({ page }) => {
  await page.goto(`${REPO}/pulls/${LARGE.oversized.number}/files`);
  await expect(page.getByText(/The diff is larger than 8 MB/)).toBeVisible();
  await expect(page.getByText(`${LARGE.archive.length} files changed`)).toBeVisible();
  for (const name of LARGE.archive) {
    await expect(file(page, name).getByText(`+${LARGE.archiveLines}`)).toBeVisible();
    await expect(toggle(page, name)).toHaveAttribute("aria-expanded", "false");
  }
  const last = LARGE.archive.at(-1) ?? "";
  await toggle(page, last).click();
  await expect(file(page, last).getByText(/^archive part 3 row 0: x+$/)).toBeVisible();
  await expect(
    file(page, last).getByText(`1,000 of ${LARGE.archiveLines.toLocaleString("en-US")} lines shown`),
  ).toBeVisible();
});

test("a commit diff over 8 MB lists its files too", async ({ page }) => {
  const pull = await admin<{ head: { sha: string } }>(
    "GET",
    `/repos/${SEED.org}/${LARGE.repo}/pulls/${LARGE.oversized.number}`,
  );
  await page.goto(`${REPO}/commit/${pull.head.sha}`);
  await expect(page.getByText(/The diff is larger than 8 MB/)).toBeVisible();
  await expect(page.getByText(`${LARGE.archive.length} files changed`)).toBeVisible();
  const first = LARGE.archive[0];
  await toggle(page, first).click();
  await expect(file(page, first).getByText(/^archive part 1 row 0: x+$/)).toBeVisible();
});

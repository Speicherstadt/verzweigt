import { expect, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { PULLS, writeFile } from "./seed-pulls.ts";

/** Pull Requests gegen das echte Forgejo: Lesen ohne Anmeldung, Review und Merge als alice an eigenen Daten */

const REPO = `/${SEED.org}/${SEED.repo}`;
const admin = api();

/** Neuer Pull Request des Administrators nach main mit einer neuen Datei; wartet, bis Forgejo ihn geprüft hat */
async function newPull(title: string): Promise<number> {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const branch = `e2e/${stamp}`;
  await writeFile(admin, {
    branch,
    from: "main",
    path: `notes/${stamp}.md`,
    content: "# Notes\n\nFirst line.\nSecond line.\n",
    message: `Add notes ${stamp}`,
  });
  const pull = await admin<{ number: number }>("POST", `/repos/${SEED.org}/${SEED.repo}/pulls`, {
    title,
    head: branch,
    base: "main",
  });
  await expect(async () => {
    const current = await admin<{ mergeable: boolean }>("GET", `/repos/${SEED.org}/${SEED.repo}/pulls/${pull.number}`);
    expect(current.mergeable).toBe(true);
  }).toPass({ timeout: 30_000 });
  return pull.number;
}

test.describe("ohne Anmeldung", () => {
  test("Liste mit offenen und gemergten Pull Requests", async ({ page }) => {
    await page.goto(REPO);
    await page.getByRole("link", { name: /Pull requests/ }).click();
    await expect(page).toHaveURL(new RegExp(`${REPO}/pulls$`));
    await expect(page.getByRole("link", { name: PULLS.greeting.title })).toBeVisible();
    await expect(page.getByRole("link", { name: PULLS.conflict.title })).toBeVisible();
    await page.getByRole("button", { name: /Closed/ }).click();
    const merged = page.getByRole("listitem").filter({ hasText: PULLS.merged.title });
    await expect(merged.getByRole("img", { name: "Merged" })).toBeVisible();
  });

  test("Unterhaltung mit Review, Faden und Prüfung; Commits und Dateien", async ({ page }) => {
    await page.goto(`${REPO}/pulls/${PULLS.greeting.number}`);
    await expect(page.getByRole("heading", { name: PULLS.greeting.title })).toBeVisible();
    await expect(page.getByRole("link", { name: PULLS.greeting.branch })).toBeVisible();
    await expect(page.getByText("Nice idea.")).toBeVisible();
    const thread = page.getByRole("region", { name: `Comments on src/main.ts, line ${PULLS.commentLine}` });
    await expect(thread.getByText(PULLS.comment)).toBeVisible();
    await expect(page.getByText("All checks have passed")).toBeVisible();
    await expect(page.getByRole("link", { name: `Details ${PULLS.check}` })).toHaveAttribute(
      "href",
      /ci\.example\.org/,
    );
    await expect(page.getByRole("button", { name: "Merge" })).toHaveCount(0);

    await page.getByRole("link", { name: "Commits" }).last().click();
    await expect(page.getByText("Take the name from the command line")).toBeVisible();
    await expect(page.getByText("Greet the user", { exact: true })).toBeVisible();

    await page.getByRole("link", { name: /Files changed/ }).click();
    await expect(page.getByRole("region", { name: "src/main.ts" }).first()).toBeVisible();
    await expect(page.getByText(PULLS.comment)).toBeVisible();
    await expect(page.getByRole("button", { name: "Submit review" })).toHaveCount(0);
  });

  test("Konflikt und gemergter Pull Request", async ({ page }) => {
    await page.goto(`${REPO}/pulls/${PULLS.conflict.number}`);
    await expect(page.getByText("Cannot be merged right now")).toBeVisible();
    await page.goto(`${REPO}/pulls/${PULLS.merged.number}`);
    await expect(page.getByText("Merged", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("merged this pull request")).toBeVisible();
  });

  test("ein Pull Request unter /issues führt zur Seite des Pull Requests", async ({ page }) => {
    await page.goto(`${REPO}/issues/${PULLS.greeting.number}`);
    await expect(page).toHaveURL(new RegExp(`${REPO}/pulls/${PULLS.greeting.number}$`));
  });
});

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  test("Zeile kommentieren und Änderungen anfordern", async ({ page }) => {
    const title = `Review me ${Date.now()}`;
    const number = await newPull(title);
    await page.goto(`${REPO}/pulls/${number}/files`);
    await page.getByRole("button", { name: "Comment on this line" }).first().click();
    await page.getByRole("textbox", { name: "Comment on this line" }).fill("Please add a second paragraph.");
    await page.getByRole("button", { name: "Add to review" }).click();
    await expect(page.getByText("Please add a second paragraph.")).toBeVisible();

    await page.getByRole("button", { name: /Submit review/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("With 1 line comment.")).toBeVisible();
    await dialog.getByRole("radio", { name: /Request changes/ }).check();
    await dialog.getByRole("textbox", { name: "Review summary" }).fill("Almost there.");
    await dialog.getByRole("button", { name: "Submit review" }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByRole("link", { name: "Conversation" }).click();
    await expect(page.getByText("requested changes")).toBeVisible();
    await expect(page.getByText("Almost there.")).toBeVisible();
    await expect(page.getByText("Please add a second paragraph.")).toBeVisible();
  });

  test("eigener Pull Request: nur kommentieren, nicht zustimmen", async ({ page }) => {
    await page.goto(`${REPO}/pulls/${PULLS.greeting.number}/files`);
    await page.getByRole("button", { name: /Submit review/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("radio", { name: /Comment/ })).toBeVisible();
    await expect(dialog.getByRole("radio", { name: /Approve/ })).toHaveCount(0);
  });

  test("Squash und mergen", async ({ page }) => {
    const title = `Merge me ${Date.now()}`;
    const number = await newPull(title);
    await page.goto(`${REPO}/pulls/${number}`);
    await expect(page.getByText("This branch has no conflicts with the target")).toBeVisible();
    await page.getByLabel("Merge style").selectOption("squash");
    await page.getByRole("button", { name: "Merge", exact: true }).click();
    await expect(page.getByText("Merged", { exact: true }).first()).toBeVisible();
    const merged = await admin<{ merged: boolean }>("GET", `/repos/${SEED.org}/${SEED.repo}/pulls/${number}`);
    expect(merged.merged).toBe(true);
  });
});

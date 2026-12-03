import { expect, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { writeFile } from "./seed-pulls.ts";
import { aliceRepo } from "./seed-settings.ts";

/**
 * Vergleich zweier Branches und „Pull Request erstellen“, dazu Titel und Beschreibung eines Pull Requests bearbeiten,
 * gegen das echte Forgejo. Angelegt wird nur in eigenen Repos von alice; acme/showcase wird nur gelesen.
 */

const admin = api();

test("ohne Anmeldung: Vergleich aus der Liste der Branches, Commits und Dateien, kein Formular", async ({ page }) => {
  await page.goto(`/${SEED.org}/${SEED.repo}/branches`);
  await page.getByRole("link", { name: "Compare develop" }).click();
  await expect(page).toHaveURL(`/${SEED.org}/${SEED.repo}/compare/main...develop`);
  await expect(page.getByRole("button", { name: "Base: main" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Compare: develop" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "2 commits" })).toBeVisible();
  await expect(page.getByText("Merge pull request 'Explain the guide'")).toBeVisible();
  await expect(page.getByRole("heading", { name: /files? changed/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create pull request" })).toHaveCount(0);
  await expect(page.getByText("to create a pull request.")).toBeVisible();
});

test("ohne Anmeldung: gleiche Branches, unbekannter Branch, nichts zu vergleichen, Fork", async ({ page }) => {
  const base = `/${SEED.org}/${SEED.repo}/compare`;
  await page.goto(`${base}/main...main`);
  await expect(page.getByText("Choose two different branches")).toBeVisible();
  await page.goto(`${base}/main...no-such-branch`);
  await expect(page.getByText("Branch not found")).toBeVisible();
  await page.goto(`${base}/develop...main`);
  await expect(page.getByText("Nothing to compare")).toBeVisible();
  await page.goto(`${base}/main...bob:topic`);
  await expect(page.getByText("Forks aren't supported here")).toBeVisible();
});

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  test("Pull Request anlegen, zweiter für denselben Kopf verweist auf den ersten, Titel und Text bearbeiten", async ({
    page,
  }) => {
    const name = await aliceRepo(admin, "compare");
    const repo = `/repos/${SEED.user}/${name}`;
    try {
      await writeFile(admin, {
        repo,
        branch: "topic",
        from: "main",
        path: "notes.md",
        content: "a\n",
        message: "Add notes",
      });
      await writeFile(admin, {
        repo,
        branch: "topic",
        path: "README.md",
        content: "# New\n",
        message: "Rewrite README",
      });

      await page.goto(`/${SEED.user}/${name}/pulls`);
      await page.getByRole("link", { name: "New pull request" }).click();
      await expect(page.getByText("Choose two different branches")).toBeVisible();
      await page.getByRole("button", { name: "Compare: main" }).click();
      await page.getByRole("option", { name: "topic" }).click();
      await expect(page).toHaveURL(`/${SEED.user}/${name}/compare/main...topic`);
      await expect(page.getByRole("heading", { name: "2 commits" })).toBeVisible();
      const files = page.getByRole("region", { name: "2 files changed" });
      await expect(files.getByRole("listitem")).toHaveText(["modifiedREADME.md", "addednotes.md"]);

      const form = page.getByRole("form", { name: "Open a pull request" });
      await expect(form.getByLabel("Title")).toHaveValue("topic");
      await form.getByLabel("Title").fill("Rewrite the README");
      await form.getByRole("textbox", { name: "Description" }).fill("Adds **notes**.");
      await form.getByRole("tab", { name: "Preview" }).click();
      await expect(form.locator("strong", { hasText: "notes" })).toBeVisible();
      await form.getByRole("button", { name: "Create pull request" }).click();
      await expect(page).toHaveURL(`/${SEED.user}/${name}/pulls/1`);
      await expect(page.getByRole("heading", { name: "Rewrite the README" })).toBeVisible();

      // Derselbe Kopf noch einmal: Forgejo antwortet 409, die Seite verlinkt den offenen Pull Request
      await page.goto(`/${SEED.user}/${name}/compare/main...topic`);
      await form.getByRole("button", { name: "Create pull request" }).click();
      await expect(form.getByRole("alert")).toContainText("A pull request for these branches is already open.");
      await form.getByRole("link", { name: "Go to #1" }).click();
      await expect(page).toHaveURL(`/${SEED.user}/${name}/pulls/1`);

      // Titel und Beschreibung bearbeiten wie bei Issues (PATCH …/issues/{index} gilt auch für Pull Requests)
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      await page.getByRole("textbox", { name: "Title" }).fill("Rewrite the README and add notes");
      await page.getByRole("button", { name: "Save" }).click();
      await expect(page.getByRole("heading", { name: "Rewrite the README and add notes" })).toBeVisible();
      const description = page.locator("article").filter({ hasText: "Adds notes." });
      await description.getByRole("button", { name: "Edit comment" }).click();
      await page.getByRole("textbox", { name: "Edit comment" }).fill("Adds notes and a new README.");
      await page.getByRole("button", { name: "Save" }).click();
      await expect(page.locator("article").filter({ hasText: "Adds notes and a new README." })).toBeVisible();
      const pull = await admin<{ title: string; body: string }>("GET", `${repo}/pulls/1`);
      expect(pull).toMatchObject({ title: "Rewrite the README and add notes", body: "Adds notes and a new README." });
    } finally {
      await admin("DELETE", repo);
    }
  });
});

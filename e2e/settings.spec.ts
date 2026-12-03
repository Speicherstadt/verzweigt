import { expect, type Page, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { aliceRepo, createUser } from "./seed-settings.ts";

/**
 * Einstellungen eines Repos gegen das echte Forgejo, als alice: Allgemeines, Gefahrenzone, Übertragen. Jeder Test legt
 * ein eigenes Repo an, das alice gehört, damit acme/showcase und acme/governance (axe) unverändert bleiben.
 * Zugriff (Mitarbeitende, Teams, Keys, Branch- und Tag-Schutz) steht in e2e/settings-access.spec.ts.
 */

const admin = api();

type ApiRepo = {
  description: string;
  website: string;
  has_projects: boolean;
  has_wiki: boolean;
  allow_merge_commits: boolean;
  allow_squash_merge: boolean;
  default_merge_style: string;
  default_branch: string;
  archived: boolean;
};

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  test("Allgemein: Beschreibung, Bereiche, Merge-Varianten und Standard-Branch speichern", async ({ page }) => {
    const name = await aliceRepo(admin, "general");
    await admin("POST", `/repos/${SEED.user}/${name}/branches`, {
      new_branch_name: "develop",
      old_branch_name: "main",
    });
    await page.goto(`/${SEED.user}/${name}`);
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL(new RegExp(`/${name}/settings$`));
    await expect(
      page.getByRole("navigation", { name: "Settings" }).getByRole("link", { name: "General" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
      "href",
      new RegExp(`/${SEED.user}/${name}/settings$`),
    );

    const about = region(page, "Repository");
    await about.getByLabel("Description").fill("Settings from Verzweigt");
    await about.getByLabel("Website").fill("not a url");
    await about.getByRole("button", { name: "Save" }).click();
    await expect(about.getByText("Enter an address starting with http:// or https://.")).toBeVisible();
    await about.getByLabel("Website").fill("https://example.org/docs");
    await about.getByRole("button", { name: "Save" }).click();
    await expect(about.getByRole("status")).toHaveText("Saved.");
    await expect(about.getByRole("button", { name: "Save" })).toBeDisabled();

    const features = region(page, "Features");
    await features.getByLabel("Projects").check();
    await features.getByLabel("Wiki").uncheck();
    await features.getByRole("button", { name: "Save" }).click();
    await expect(features.getByRole("status")).toHaveText("Saved.");

    const pulls = region(page, "Pull requests");
    for (const style of [
      "Create merge commit",
      "Rebase and merge",
      "Rebase, then create merge commit",
      "Squash and merge",
      "Fast-forward only",
    ]) {
      await pulls.getByLabel(style, { exact: true }).uncheck();
    }
    await expect(pulls.getByRole("alert")).toHaveText("Allow at least one merge style.");
    await pulls.getByLabel("Squash and merge", { exact: true }).check();
    await expect(pulls.getByRole("alert")).toHaveText("The default merge style has to be one of the allowed ones.");
    await pulls.getByLabel("Default merge style").selectOption("squash");
    await pulls.getByRole("button", { name: "Save" }).click();
    await expect(pulls.getByRole("status")).toHaveText("Saved.");

    const branch = region(page, "Default branch");
    await branch.getByLabel("Branch").selectOption("develop");
    await branch.getByRole("button", { name: "Save" }).click();
    await expect(branch.getByRole("status")).toHaveText("Saved.");

    const saved = await admin<ApiRepo>("GET", `/repos/${SEED.user}/${name}`);
    expect(saved).toMatchObject({
      description: "Settings from Verzweigt",
      website: "https://example.org/docs",
      has_projects: true,
      has_wiki: false,
      allow_merge_commits: false,
      allow_squash_merge: true,
      default_merge_style: "squash",
      default_branch: "develop",
    });
    // Nach dem Neuladen zeigt das Formular den gespeicherten Stand
    await page.reload();
    await expect(region(page, "Repository").getByLabel("Description")).toHaveValue("Settings from Verzweigt");
    await expect(region(page, "Features").getByLabel("Projects")).toBeChecked();
  });

  test("Gefahrenzone: umbenennen und archivieren", async ({ page }) => {
    const name = await aliceRepo(admin, "danger");
    await page.goto(`/${SEED.user}/${name}/settings`);
    const danger = region(page, "Danger zone");
    await danger.getByLabel("New name").fill(`${name} x`);
    await expect(danger.getByText("Use letters, numbers, dashes, underscores and dots.")).toBeVisible();
    await expect(danger.getByRole("button", { name: "Rename repository" })).toBeDisabled();
    await danger.getByLabel("New name").fill(`${name}-renamed`);
    await danger.getByRole("button", { name: "Rename repository" }).click();
    await expect(page).toHaveURL(new RegExp(`/${SEED.user}/${name}-renamed/settings$`));
    await expect(page.getByRole("heading", { level: 1 })).toContainText(`${name}-renamed`);

    await danger.getByRole("button", { name: "Archive repository" }).click();
    const dialog = page.getByRole("dialog", { name: "Archive this repository?" });
    await dialog.getByRole("button", { name: "Archive repository" }).click();
    await expect(page.getByText("Archived", { exact: true })).toBeVisible();
    expect((await admin<ApiRepo>("GET", `/repos/${SEED.user}/${name}-renamed`)).archived).toBe(true);

    await danger.getByRole("button", { name: "Unarchive repository" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Unarchive repository" }).click();
    // exact: „Archive repository“ steckt auch in „Unarchive repository“
    await expect(danger.getByRole("button", { name: "Archive repository", exact: true })).toBeVisible();
    expect((await admin<ApiRepo>("GET", `/repos/${SEED.user}/${name}-renamed`)).archived).toBe(false);
  });

  test("Übertragen: wartet auf das Ziel, das Ziel nimmt an", async ({ page }) => {
    const bob = await createUser(admin, "bob");
    const name = await aliceRepo(admin, "transfer");
    await page.goto(`/${SEED.user}/${name}/settings`);
    const danger = region(page, "Danger zone");
    await danger.getByLabel("New owner").fill(bob);
    await expect(danger.getByRole("button", { name: "Transfer repository" })).toBeDisabled();
    await danger.getByLabel(`Type ${name} to confirm`).fill(name);
    await danger.getByRole("button", { name: "Transfer repository" }).click();
    // alice darf bei bob keine Repos anlegen: Die Übertragung wartet (StartRepositoryTransfer)
    await expect(danger.getByText(`Waiting for ${bob} to accept the transfer.`)).toBeVisible();
    await expect(page.getByText(`alice wants to transfer this repository to ${bob}.`)).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept transfer" })).toHaveCount(0);
    await api(bob)("POST", `/repos/${SEED.user}/${name}/transfer/reject`);

    // Umgekehrt: bob überträgt sein öffentliches Repo an alice, alice nimmt im Repo-Kopf an
    const gift = `gift-${Date.now()}`;
    await admin("POST", `/admin/users/${bob}/repos`, { name: gift, auto_init: true });
    await api(bob)("POST", `/repos/${bob}/${gift}/transfer`, { new_owner: SEED.user });
    await page.goto(`/${bob}/${gift}`);
    await expect(page.getByText(`${bob} wants to transfer this repository to alice.`)).toBeVisible();
    await page.getByRole("button", { name: "Accept transfer" }).click();
    await expect(page).toHaveURL(new RegExp(`/${SEED.user}/${gift}$`));
    await expect(page.getByRole("link", { name: "Settings" })).toBeVisible();
    // Öffentlich musste es sein, damit alice es sehen und annehmen kann; danach weg, damit Erkunden gleich bleibt
    await admin("DELETE", `/repos/${SEED.user}/${gift}`);
  });

  test("ohne Admin-Recht keine Einstellungen", async ({ page }) => {
    // alice darf acme/showcase nur schreiben (e2e/seed-issues.ts)
    await page.goto(`/${SEED.org}/${SEED.repo}`);
    await expect(
      page.getByRole("navigation", { name: "Repository" }).getByRole("link", { name: "Code" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
    await page.goto(`/${SEED.org}/${SEED.repo}/settings`);
    await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
    await page.goto(`/${SEED.org}/${SEED.repo}/settings/branches`);
    await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  });
});

test("ohne Anmeldung führen die Einstellungen zur Anmeldung", async ({ page }) => {
  await page.goto(`/${SEED.org}/${SEED.repo}`);
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
  await page.goto(`/${SEED.org}/${SEED.repo}/settings`);
  await expect(page.locator("#user_name")).toBeVisible();
});

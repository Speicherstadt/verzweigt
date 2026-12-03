import { expect, type Page, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { aliceRepo } from "./seed-settings.ts";

/**
 * Webhooks und Mirrors gegen das echte Forgejo, als alice. Jeder Test arbeitet in eigenen privaten Repos und löscht
 * sie am Ende. Ein Push-Mirror zielt auf ein Repo derselben Instanz (ALLOW_LOCALNETWORKS in e2e/forgejo.ts); Forgejo
 * erreicht sich im Container unter localhost:3000.
 */

const admin = api();

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

async function confirm(page: Page, button: string) {
  await page.getByRole("dialog").getByRole("button", { name: button, exact: true }).click();
}

type ApiHook = { id: number; events: string[]; content_type: string; active: boolean; branch_filter: string };

test.use({ storageState: ALICE_STATE });

test("Webhooks: anlegen mit Auswahl, testen, bearbeiten, löschen", async ({ page }) => {
  const name = await aliceRepo(admin, "hooks");
  const hooks = () => admin<ApiHook[]>("GET", `/repos/${SEED.user}/${name}/hooks`);
  const url = `https://example.org/hooks/${name}`;
  await page.goto(`/${SEED.user}/${name}/settings/hooks`);
  await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
    "href",
    new RegExp(`/${name}/settings/hooks$`),
  );
  const panel = region(page, "Webhooks");
  await expect(panel.getByText("No webhooks yet")).toBeVisible();

  await panel.getByRole("button", { name: "Add webhook" }).click();
  await panel.getByLabel("Target URL").fill("ftp://example.org");
  await expect(panel.getByText("Enter an address starting with http:// or https://.")).toBeVisible();
  await panel.getByLabel("Target URL").fill(url);
  await panel.getByLabel("Content type").selectOption("form");
  await panel.getByLabel("Secret").fill("signing-secret");
  await panel.getByLabel("Custom events").check();
  await panel.getByRole("group", { name: "Repository" }).getByLabel("Release").check();
  await panel.getByLabel("Branch filter").fill("main");
  await panel.getByRole("button", { name: "Add webhook" }).click();

  const row = panel.getByRole("listitem").filter({ hasText: url });
  await expect(row).toContainText("2 events");
  await expect(row).toContainText("Branches: main");
  const [created] = await hooks();
  expect(created).toMatchObject({ content_type: "form", active: true, branch_filter: "main" });
  expect(created?.events.sort()).toEqual(["push", "release"]);

  // Forgejo nimmt die Testzustellung an und stellt sie im Hintergrund zu
  await row.getByRole("button", { name: `Test ${url}` }).click();
  await expect(row.getByRole("status")).toHaveText("Test delivery queued");

  await row.getByRole("button", { name: `Edit ${url}` }).click();
  await panel.getByLabel("All events").check();
  await panel.getByLabel("Active").uncheck();
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("All events");
  await expect(row).toContainText("Inactive");
  const [edited] = await hooks();
  expect(edited?.active).toBe(false);
  expect(edited?.events).toContain("pull_request_review_request");

  await row.getByRole("button", { name: `Delete ${url}` }).click();
  await confirm(page, "Delete");
  await expect(panel.getByText("No webhooks yet")).toBeVisible();
  expect(await hooks()).toEqual([]);
  await admin("DELETE", `/repos/${SEED.user}/${name}`);
});

type ApiMirror = { remote_name: string };

test("Push-Mirror: anlegen, abgleichen in ein Repo derselben Instanz, löschen", async ({ page }) => {
  const source = await aliceRepo(admin, "push-src");
  const target = `push-dst-${Date.now()}`;
  await admin("POST", `/admin/users/${SEED.user}/repos`, { name: target, private: true });
  await page.goto(`/${SEED.user}/${source}/settings/mirrors`);
  const panel = region(page, "Push mirrors");
  await expect(panel.getByText("No push mirrors yet")).toBeVisible();
  // Ein Repo ohne Pull-Mirror hat keinen Abschnitt dafür
  await expect(region(page, "Pull mirror")).toHaveCount(0);

  const address = `http://localhost:3000/${SEED.user}/${target}.git`;
  await panel.getByLabel("Repository URL").fill(address);
  await panel.getByLabel("Username").fill(SEED.user);
  await panel.getByLabel("Password or token").fill("alice-Passw0rd-e2e");
  await panel.getByLabel("Interval").fill("1d");
  await expect(panel.getByText("Use hours, minutes or seconds, like 8h, 1h30m or 30m.")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Add push mirror" })).toBeDisabled();
  await panel.getByLabel("Interval").fill("8h");
  await panel.getByRole("button", { name: "Add push mirror" }).click();

  const row = panel.getByRole("listitem").filter({ hasText: address });
  await expect(row).toContainText("Every 8h");
  await expect(row).toContainText("Never synced");

  await panel.getByRole("button", { name: "Sync now" }).click();
  await expect(panel.getByRole("status")).toHaveText("All push mirrors are synced.");
  await expect(async () => {
    const repo = await admin<{ empty: boolean }>("GET", `/repos/${SEED.user}/${target}`);
    expect(repo.empty).toBe(false);
  }).toPass();

  await row.getByRole("button", { name: `Delete ${address}` }).click();
  await confirm(page, "Delete");
  await expect(panel.getByText("No push mirrors yet")).toBeVisible();
  expect(await admin<ApiMirror[]>("GET", `/repos/${SEED.user}/${source}/push_mirrors`)).toEqual([]);
  await admin("DELETE", `/repos/${SEED.user}/${source}`);
  await admin("DELETE", `/repos/${SEED.user}/${target}`);
});

test("Pull-Mirror: Abstand ändern und jetzt abgleichen", async ({ page }) => {
  const name = `pull-mirror-${Date.now()}`;
  await admin("POST", "/repos/migrate", {
    clone_addr: `http://localhost:3000/${SEED.org}/${SEED.repo}.git`,
    repo_owner: SEED.user,
    repo_name: name,
    mirror: true,
    mirror_interval: "8h",
    private: true,
  });
  await page.goto(`/${SEED.user}/${name}/settings/mirrors`);
  const panel = region(page, "Pull mirror");
  await expect(panel).toContainText(`/${SEED.org}/${SEED.repo}`);
  await expect(panel.getByLabel("Interval")).toHaveValue("8h");

  // Unter dem Minimum der Instanz (10m) lehnt Forgejo ab
  await panel.getByLabel("Interval").fill("1m");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByRole("alert")).toContainText("Forgejo didn't accept this interval.");
  await panel.getByLabel("Interval").fill("90m");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByLabel("Interval")).toHaveValue("1h30m");
  const repo = await admin<{ mirror_interval: string }>("GET", `/repos/${SEED.user}/${name}`);
  expect(repo.mirror_interval).toBe("1h30m0s");

  await panel.getByRole("button", { name: "Sync now" }).click();
  await expect(panel.getByRole("status").filter({ hasText: "Sync queued" })).toBeVisible();
  await admin("DELETE", `/repos/${SEED.user}/${name}`);
});

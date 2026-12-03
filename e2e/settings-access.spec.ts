import { expect, type Page, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { aliceRepo, createUser, sshPublicKey } from "./seed-settings.ts";

/**
 * Zugriff auf ein Repo gegen das echte Forgejo, als alice: Mitarbeitende, Teams einer Organisation, Deploy Keys,
 * Branch- und Tag-Schutz. Jeder Test arbeitet in einem eigenen Repo.
 */

const admin = api();

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Bestätigt den Dialog, den ein Knopf zum Entfernen oder Löschen öffnet */
async function confirm(page: Page, button: string) {
  await page.getByRole("dialog").getByRole("button", { name: button, exact: true }).click();
}

test.use({ storageState: ALICE_STATE });

test("Mitarbeitende: hinzufügen mit Vorschlag, Recht ändern, entfernen", async ({ page }) => {
  const carol = await createUser(admin, "carol");
  const name = await aliceRepo(admin, "collab");
  await page.goto(`/${SEED.user}/${name}/settings/collaboration`);
  const panel = region(page, "Collaborators");
  await expect(panel.getByText("No collaborators yet")).toBeVisible();

  await panel.getByLabel("Username").fill("nobody-at-all");
  await panel.getByRole("button", { name: "Add collaborator" }).click();
  await expect(panel.getByRole("alert")).toHaveText("There is no user with that name.");

  // Ein Anfang des Namens, der nur auf wenige Personen passt: Forgejo schlägt höchstens acht vor, und im Container
  // bleiben Personen früherer Läufe
  await panel.getByLabel("Username").fill(carol.slice(0, -3));
  await expect(page.locator(`datalist option[value="${carol}"]`)).toBeAttached();
  await panel.getByLabel("Username").fill(carol);
  await panel.getByLabel("Permission", { exact: true }).selectOption("read");
  await panel.getByRole("button", { name: "Add collaborator" }).click();
  const row = panel.getByRole("list", { name: "Collaborators" }).getByRole("listitem").filter({ hasText: carol });
  await expect(row.getByLabel(`Permission of ${carol}`)).toHaveValue("read");

  await row.getByLabel(`Permission of ${carol}`).selectOption("admin");
  await expect(async () => {
    const { permission } = await admin<{ permission: string }>(
      "GET",
      `/repos/${SEED.user}/${name}/collaborators/${carol}/permission`,
    );
    expect(permission).toBe("admin");
  }).toPass();

  await row.getByRole("button", { name: `Remove ${carol}` }).click();
  await expect(page.getByRole("dialog", { name: `Remove ${carol}?` })).toBeVisible();
  await confirm(page, "Remove");
  await expect(panel.getByText("No collaborators yet")).toBeVisible();
  await admin("DELETE", `/repos/${SEED.user}/${name}`);
  await admin("DELETE", `/admin/users/${carol}`);
});

test("Teams einer Organisation: hinzufügen und entfernen", async ({ page }) => {
  const org = `teams-${Date.now()}`;
  // Repo-Admins dürfen Teams nur ändern, wenn die Organisation es erlaubt (changeRepoTeam)
  await admin("POST", "/orgs", { username: org, visibility: "public", repo_admin_change_team_access: true });
  await admin("POST", `/orgs/${org}/repos`, { name: "service", auto_init: true, private: true });
  await admin("POST", `/orgs/${org}/teams`, { name: "reviewers", permission: "read", units: ["repo.code"] });
  await admin("PUT", `/repos/${org}/service/collaborators/${SEED.user}`, { permission: "admin" });

  await page.goto(`/${org}/service/settings/collaboration`);
  const teams = region(page, "Teams");
  // Owners hat Zugriff auf alle Repos der Organisation und lässt sich nicht entfernen
  const owners = teams.getByRole("listitem").filter({ hasText: "Owners" });
  await expect(owners).toContainText("All repositories");
  await expect(owners.getByRole("button")).toHaveCount(0);
  // alice ist kein Mitglied und sieht die Teams der Organisation nicht; der Name lässt sich eintippen
  await teams.getByLabel("Team", { exact: true }).fill("ghosts");
  await teams.getByRole("button", { name: "Add team" }).click();
  await expect(teams.getByRole("alert")).toHaveText("The organization has no team with that name.");
  await teams.getByLabel("Team", { exact: true }).fill("reviewers");
  await teams.getByRole("button", { name: "Add team" }).click();
  const row = teams.getByRole("listitem").filter({ hasText: "reviewers" });
  await expect(row).toContainText("read");

  await row.getByRole("button", { name: "Remove reviewers" }).click();
  await confirm(page, "Remove");
  await expect(row).toHaveCount(0);
  await admin("DELETE", `/repos/${org}/service`);
  await admin("DELETE", `/orgs/${org}`);
});

test("Deploy Keys: ungültiger Schlüssel, hinzufügen, löschen", async ({ page }) => {
  const name = await aliceRepo(admin, "keys");
  await page.goto(`/${SEED.user}/${name}/settings/keys`);
  const panel = region(page, "Deploy keys");
  await expect(panel.getByText("No deploy keys")).toBeVisible();
  await panel.getByLabel("Title").fill("CI server");
  await panel.getByLabel("Key", { exact: true }).fill("ssh-ed25519 not-a-key");
  await panel.getByRole("button", { name: "Add key" }).click();
  await expect(panel.getByRole("alert")).toHaveText("This isn't a valid public SSH key.");

  await panel.getByLabel("Key", { exact: true }).fill(sshPublicKey());
  await panel.getByLabel("Read-only").uncheck();
  await panel.getByRole("button", { name: "Add key" }).click();
  const row = panel.getByRole("listitem").filter({ hasText: "CI server" });
  await expect(row).toContainText("Read and write");
  await expect(row).toContainText("SHA256:");
  expect(await admin<unknown[]>("GET", `/repos/${SEED.user}/${name}/keys`)).toHaveLength(1);

  await row.getByRole("button", { name: "Delete CI server" }).click();
  await confirm(page, "Delete");
  await expect(panel.getByText("No deploy keys")).toBeVisible();
});

type ApiRule = {
  rule_name: string;
  enable_push: boolean;
  enable_push_whitelist: boolean;
  push_whitelist_usernames: string[];
  required_approvals: number;
  enable_status_check: boolean;
  status_check_contexts: string[];
  block_on_rejected_reviews: boolean;
};

test("Branch-Schutz: anlegen, bearbeiten, löschen", async ({ page }) => {
  const name = await aliceRepo(admin, "branches");
  const rules = `/repos/${SEED.user}/${name}/branch_protections`;
  await admin("POST", rules, { rule_name: "main" });
  await page.goto(`/${SEED.user}/${name}/settings/branches`);
  const panel = region(page, "Branch protection");

  await panel.getByRole("button", { name: "Add rule" }).click();
  await panel.getByLabel("Rule name").fill("main");
  await panel.getByRole("button", { name: "Create rule" }).click();
  await expect(panel.getByRole("alert")).toHaveText("A rule with this name already exists.");

  await panel.getByLabel("Rule name").fill("release/*");
  await panel.getByLabel("Only these people may push").check();
  await panel.getByLabel("People allowed to push").fill("alice");
  await panel.getByLabel("Required approvals").fill("2");
  await panel.getByLabel("Block merging when changes are requested").check();
  await panel.getByLabel("Require status checks to pass before merging").check();
  await panel.getByLabel("Required checks").fill("ci/*");
  await panel.getByRole("button", { name: "Create rule" }).click();
  const row = panel.getByRole("listitem").filter({ hasText: "release/*" });
  await expect(row).toContainText("2 approvals");
  await expect(row).toContainText("Pushes by 1 person");
  await expect(row).toContainText("Status checks");
  const created = await admin<ApiRule>("GET", `${rules}/${encodeURIComponent("release/*")}`);
  expect(created).toMatchObject({
    enable_push: true,
    enable_push_whitelist: true,
    push_whitelist_usernames: ["alice"],
    required_approvals: 2,
    block_on_rejected_reviews: true,
    enable_status_check: true,
    status_check_contexts: ["ci/*"],
  });

  await row.getByRole("button", { name: "Edit release/*" }).click();
  await panel.getByLabel("Required approvals").fill("1");
  await panel.getByLabel("Nobody may push; changes come in through pull requests").check();
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("1 approval");
  await expect(row).toContainText("No pushes");
  const edited = await admin<ApiRule>("GET", `${rules}/${encodeURIComponent("release/*")}`);
  expect(edited).toMatchObject({ required_approvals: 1, enable_push: false, push_whitelist_usernames: [] });

  await row.getByRole("button", { name: "Delete release/*" }).click();
  await confirm(page, "Delete");
  await expect(row).toHaveCount(0);
  expect((await admin<ApiRule[]>("GET", rules)).map((rule) => rule.rule_name)).toEqual(["main"]);
});

test("Tag-Schutz: anlegen und löschen", async ({ page }) => {
  const name = await aliceRepo(admin, "tags");
  await page.goto(`/${SEED.user}/${name}/settings/tags`);
  const panel = region(page, "Tag protection");
  await expect(panel.getByText("No protected tags")).toBeVisible();
  await panel.getByLabel("Tag pattern").fill("v*");
  await expect(panel.getByRole("button", { name: "Protect tags" })).toBeDisabled();
  await panel.getByLabel("Allowed people").fill("alice");
  // Repos von Personen haben keine Teams
  await expect(panel.getByLabel("Allowed teams")).toHaveCount(0);
  await panel.getByRole("button", { name: "Protect tags" }).click();
  const row = panel.getByRole("listitem").filter({ hasText: "v*" });
  await expect(row).toContainText("Allowed: alice");
  const [rule] = await admin<{ name_pattern: string; whitelist_usernames: string[] }[]>(
    "GET",
    `/repos/${SEED.user}/${name}/tag_protections`,
  );
  expect(rule).toMatchObject({ name_pattern: "v*", whitelist_usernames: ["alice"] });

  await row.getByRole("button", { name: "Delete v*" }).click();
  await confirm(page, "Delete");
  await expect(panel.getByText("No protected tags")).toBeVisible();
});

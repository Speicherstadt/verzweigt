import { expect, type Page, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE, signIn } from "./auth.ts";
import { SEED } from "./seed.ts";
import { createUser, OTHER_PASSWORD } from "./seed-settings.ts";

/**
 * Profil mit Gefahrenzone, Mitglieder, Teams und Webhooks einer Organisation gegen das echte Forgejo. Jeder Test legt eine eigene Organisation
 * mit alice als Owner an (und weitere Personen) und löscht sie am Ende; workshop und acme bleiben unberührt.
 */

const admin = api();

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const nav = (page: Page) => page.getByRole("navigation", { name: "Settings" });

async function confirm(page: Page, button: string) {
  await page.getByRole("dialog").getByRole("button", { name: button, exact: true }).click();
}

/** Ein rotes Pixel als PNG */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==",
  "base64",
);

async function aliceOrg(prefix: string): Promise<string> {
  const org = `${prefix}-${Date.now()}`;
  await admin("POST", `/admin/users/${SEED.user}/orgs`, { username: org, visibility: "private" });
  return org;
}

/** Forgejo löscht keine Organisation mit Repos (DeleteOrganization in services/org/org.go) */
async function cleanUp(org: string, users: string[] = []) {
  const repos = await admin<{ name: string }[]>("GET", `/orgs/${org}/repos`);
  await Promise.all(repos.map((repo) => admin("DELETE", `/repos/${org}/${repo.name}`)));
  await admin("DELETE", `/orgs/${org}`);
  await Promise.all(users.map((login) => admin("DELETE", `/admin/users/${login}?purge=true`)));
}

const teamId = async (org: string, name: string) =>
  (await admin<{ id: number; name: string }[]>("GET", `/orgs/${org}/teams`)).find((team) => team.name === name)?.id;

test.describe("als Owner", () => {
  test.use({ storageState: ALICE_STATE });

  test("Profil und Avatar der Organisation", async ({ page }) => {
    const org = await aliceOrg("profile");
    await page.goto(`/${org}`);
    await page.getByRole("main").getByRole("link", { name: "Settings", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/org/${org}/settings$`));
    await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
      "href",
      new RegExp(`/org/${org}/settings$`),
    );
    await expect(nav(page).getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");

    const profile = region(page, "Profile");
    const save = profile.getByRole("button", { name: "Save" });
    await expect(save).toBeDisabled();
    await profile.getByLabel("Full name").fill("Werft Hamburg");
    await profile.getByLabel("Email").fill("werft@example.org");
    await profile.getByLabel("Website").fill("example.org");
    await profile.getByLabel("Location").fill("Hamburg");
    await profile.getByLabel("Description").fill("Baut Schiffe.");
    await profile.getByLabel("Visibility").selectOption("limited");
    await profile.getByLabel("Repository admins may add and remove teams").check();
    await save.click();
    await expect(profile.getByText("Enter an address starting with http:// or https://.")).toBeVisible();
    await profile.getByLabel("Website").fill("https://example.org");
    await save.click();
    await expect(profile.getByRole("status")).toHaveText("Saved.");
    expect(await admin("GET", `/orgs/${org}`)).toMatchObject({
      full_name: "Werft Hamburg",
      email: "werft@example.org",
      website: "https://example.org",
      location: "Hamburg",
      description: "Baut Schiffe.",
      visibility: "limited",
      repo_admin_change_team_access: true,
    });
    // Der Kopf der Einstellungen zeigt den neuen Namen
    await expect(page.getByRole("main").getByRole("link", { name: "Werft Hamburg" })).toBeVisible();

    const avatar = region(page, "Avatar");
    const before = await admin<{ avatar_url: string }>("GET", `/orgs/${org}`);
    await avatar.locator('input[type="file"]').setInputFiles({ name: "a.png", mimeType: "image/png", buffer: PNG });
    await expect(avatar.getByRole("status")).toHaveText("Saved.");
    const after = await admin<{ avatar_url: string }>("GET", `/orgs/${org}`);
    expect(after.avatar_url).not.toBe(before.avatar_url);
    await avatar.getByRole("button", { name: "Remove avatar" }).click();
    await confirm(page, "Remove avatar");
    await expect(avatar.getByRole("status")).toHaveText("Saved.");
    expect((await admin<{ avatar_url: string }>("GET", `/orgs/${org}`)).avatar_url).not.toBe(after.avatar_url);
    await cleanUp(org);
  });

  test("Teams: anlegen, Mitglieder und Repos ändern, bearbeiten und löschen", async ({ page }) => {
    const org = await aliceOrg("teams");
    await admin("POST", `/orgs/${org}/repos`, { name: "docs", auto_init: true });
    const mate = await createUser(admin, "teammate");
    await page.goto(`/org/${org}/settings/teams`);
    await expect(nav(page).getByRole("link", { name: "Teams" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
      "href",
      new RegExp(`/org/${org}/teams$`),
    );
    await expect(region(page, "Teams").getByRole("listitem").filter({ hasText: "Owners" })).toContainText("Owner");

    const form = region(page, "New team");
    await form.getByLabel("Team name").fill("dev team");
    await form.getByLabel("Description").fill("Builds things");
    await form.getByLabel("Issues").selectOption("write");
    await form.getByRole("button", { name: "Create team" }).click();
    await expect(form.getByText("Use letters, numbers, dashes, underscores and dots.")).toBeVisible();
    await form.getByLabel("Team name").fill("devs");
    await form.getByRole("button", { name: "Create team" }).click();
    await expect(page).toHaveURL(new RegExp(`/org/${org}/settings/teams/devs$`));
    await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
      "href",
      new RegExp(`/org/${org}/teams/devs$`),
    );
    await expect(nav(page).getByRole("link", { name: "Teams" })).toHaveAttribute("aria-current", "page");
    const id = await teamId(org, "devs");
    expect(await admin("GET", `/teams/${id}`)).toMatchObject({
      description: "Builds things",
      permission: "read",
      units_map: { "repo.code": "read", "repo.issues": "write", "repo.pulls": "read", "repo.wiki": "none" },
    });

    const members = region(page, "Members");
    await members.getByLabel("Username").fill(mate);
    await members.getByRole("button", { name: "Add member" }).click();
    await expect(members.getByRole("listitem").filter({ hasText: mate })).toBeVisible();
    expect(await admin("GET", `/teams/${id}/members`)).toMatchObject([{ login: mate }]);

    const repos = region(page, "Repositories");
    await repos.getByLabel("Repository").selectOption("docs");
    await repos.getByRole("button", { name: "Add repository" }).click();
    await expect(repos.getByRole("listitem").filter({ hasText: "docs" })).toBeVisible();
    await repos.getByRole("button", { name: "Remove docs" }).click();
    await confirm(page, "Remove");
    await expect(repos.getByText("No repositories yet")).toBeVisible();

    const settings = region(page, "Team settings");
    await settings.getByLabel("Team name").fill("developers");
    await settings.getByRole("radio", { name: /Administrator/ }).check();
    await settings.getByLabel("All repositories").check();
    await settings.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL(new RegExp(`/org/${org}/settings/teams/developers$`));
    expect(await admin("GET", `/teams/${id}`)).toMatchObject({
      name: "developers",
      permission: "admin",
      includes_all_repositories: true,
    });
    await expect(repos.getByText("The team has access to all repositories of the organization.")).toBeVisible();
    await expect(repos.getByRole("listitem").filter({ hasText: "docs" })).toBeVisible();

    await members.getByRole("button", { name: `Remove ${mate}` }).click();
    await confirm(page, "Remove");
    await expect(members.getByText("No members yet")).toBeVisible();

    await region(page, "Danger zone").getByRole("button", { name: "Delete team" }).click();
    await confirm(page, "Delete");
    await expect(page).toHaveURL(new RegExp(`/org/${org}/settings/teams$`));
    await expect(region(page, "Teams").getByRole("link", { name: "developers" })).toHaveCount(0);

    // Owners: kein Bearbeiten und Löschen, der letzte Owner lässt sich nicht entfernen
    await region(page, "Teams").getByRole("link", { name: "Owners" }).click();
    await expect(region(page, "Team settings")).toContainText("Owners have full access");
    await expect(page.getByRole("button", { name: "Delete team" })).toHaveCount(0);
    await expect(region(page, "Members").getByRole("listitem").filter({ hasText: SEED.user })).toBeVisible();
    await expect(region(page, "Members").getByRole("button", { name: /Remove/ })).toHaveCount(0);
    await cleanUp(org, [mate]);
  });

  test("Webhooks der Organisation: anlegen, bearbeiten, löschen, ohne Test", async ({ page }) => {
    const org = await aliceOrg("hooks");
    const hooks = () => admin<{ id: number; events: string[]; active: boolean }[]>("GET", `/orgs/${org}/hooks`);
    const url = `https://example.org/hooks/${org}`;
    await page.goto(`/org/${org}/settings`);
    await nav(page).getByRole("link", { name: "Webhooks" }).click();
    await expect(page).toHaveURL(new RegExp(`/org/${org}/settings/hooks$`));
    await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
      "href",
      new RegExp(`/org/${org}/settings/hooks$`),
    );
    const panel = region(page, "Webhooks");
    await expect(panel).toContainText("in any repository of the organization");
    await expect(panel.getByText("No webhooks yet")).toBeVisible();

    await panel.getByRole("button", { name: "Add webhook" }).click();
    await panel.getByLabel("Target URL").fill(url);
    await panel.getByLabel("Custom events").check();
    await panel.getByRole("group", { name: "Repository" }).getByLabel("Repository created or deleted").check();
    await panel.getByRole("button", { name: "Add webhook" }).click();
    const row = panel.getByRole("listitem").filter({ hasText: url });
    await expect(row).toContainText("2 events");
    expect((await hooks())[0]?.events.sort()).toEqual(["push", "repository"]);
    // Die API hat für Hooks einer Organisation keine Test-Zustellung (routers/api/v1/api.go)
    await expect(row.getByRole("button", { name: `Test ${url}` })).toHaveCount(0);

    await row.getByRole("button", { name: `Edit ${url}` }).click();
    await panel.getByLabel("Active").uncheck();
    await panel.getByRole("button", { name: "Save" }).click();
    await expect(row).toContainText("Inactive");
    expect((await hooks())[0]?.active).toBe(false);

    await row.getByRole("button", { name: `Delete ${url}` }).click();
    await confirm(page, "Delete");
    await expect(panel.getByText("No webhooks yet")).toBeVisible();
    expect(await hooks()).toEqual([]);
    await cleanUp(org);
  });

  test("Gefahrenzone: Organisation umbenennen und löschen", async ({ page }) => {
    const org = await aliceOrg("danger");
    const renamed = `${org}-neu`;
    await admin("POST", `/orgs/${org}/repos`, { name: "keep", private: true });
    await page.goto(`/org/${org}/settings`);
    const danger = region(page, "Danger zone");
    const rename = danger.getByRole("form", { name: "Rename organization" });
    const submitRename = rename.getByRole("button", { name: "Rename organization" });
    await rename.getByLabel("New name").fill("bad--name");
    await expect(rename.getByText(/not two in a row/)).toBeVisible();
    await rename.getByLabel("New name").fill(SEED.org);
    await expect(submitRename).toBeDisabled();
    await rename.getByLabel(`Type ${org} to confirm`).fill(org);
    // Forgejo antwortet mit 422 (RenameOrg in routers/api/v1/org/org.go)
    await submitRename.click();
    await expect(rename.getByRole("alert")).toHaveText("That name is already taken.");
    await rename.getByLabel("New name").fill(renamed);
    await submitRename.click();
    await expect(page).toHaveURL(new RegExp(`/org/${renamed}/settings$`));
    await expect(page.getByRole("main").getByRole("link", { name: renamed })).toBeVisible();
    expect((await admin<{ name: string }>("GET", `/orgs/${renamed}`)).name).toBe(renamed);

    // Mit Repo lehnt Forgejo ab (500 ohne Text); Verzweigt nennt den Grund
    const remove = region(page, "Danger zone").getByRole("form", { name: "Delete organization" });
    const submitDelete = remove.getByRole("button", { name: "Delete organization" });
    await expect(submitDelete).toBeDisabled();
    await remove.getByLabel(`Type ${renamed} to confirm`).fill(renamed);
    await submitDelete.click();
    await expect(remove.getByRole("alert")).toHaveText(
      "The organization still owns repositories. Transfer or delete them first.",
    );
    await admin("DELETE", `/repos/${renamed}/keep`);
    await submitDelete.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(admin("GET", `/orgs/${renamed}`)).rejects.toThrow(/404/);
  });

  test("Mitglieder: Owner entfernt jemanden und macht sich sichtbar", async ({ page }) => {
    const org = await aliceOrg("members");
    const login = await createUser(admin, "member");
    const team = await admin<{ id: number }>("POST", `/orgs/${org}/teams`, {
      name: "readers",
      permission: "read",
      units_map: { "repo.code": "read" },
    });
    await admin("PUT", `/teams/${team.id}/members/${login}`);
    await page.goto(`/org/${org}/settings/members`);
    await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
      "href",
      new RegExp(`/org/${org}/members$`),
    );
    const members = region(page, "Members");
    const alice = members.getByRole("listitem").filter({ hasText: SEED.user });
    await expect(alice).toContainText("Owner");
    await expect(alice.getByRole("button", { name: /Remove/ })).toHaveCount(0);
    await alice.getByRole("button", { name: "Show on my profile" }).click();
    await expect(alice.getByRole("button", { name: "Hide from my profile" })).toBeVisible();
    // Als alice: Administratoren sähen alle (PublicOnly in models/organization/org.go)
    expect(await api(SEED.user)("GET", `/orgs/${org}/public_members`)).toMatchObject([{ login: SEED.user }]);

    await members.getByRole("button", { name: `Remove ${login}` }).click();
    await confirm(page, "Remove");
    await expect(members.getByRole("listitem").filter({ hasText: login })).toHaveCount(0);
    expect(await admin<unknown[]>("GET", `/orgs/${org}/members`)).toHaveLength(1);
    await cleanUp(org, [login]);
  });
});

test("Mitglied ohne Owner: sieht Mitglieder und eigene Teams lesend, Profil, Webhooks und Actions nicht", async ({
  page,
}) => {
  const org = await aliceOrg("readonly");
  const login = await createUser(admin, "reader");
  const readers = await admin<{ id: number }>("POST", `/orgs/${org}/teams`, {
    name: "readers",
    description: "Reads code",
    permission: "read",
    units_map: { "repo.code": "read" },
  });
  await admin("POST", `/orgs/${org}/teams`, { name: "others", permission: "read", units_map: { "repo.code": "read" } });
  await admin("PUT", `/teams/${readers.id}/members/${login}`);
  await signIn(page, login, OTHER_PASSWORD, `/${org}`);

  await page.getByRole("main").getByRole("link", { name: "Members and teams" }).click();
  await expect(page).toHaveURL(new RegExp(`/org/${org}/settings/members$`));
  await expect(page.getByRole("heading", { name: "Members and teams" })).toBeVisible();
  await expect(nav(page).getByRole("link")).toHaveText(["Members", "Teams"]);
  const members = region(page, "Members");
  await expect(members.getByRole("listitem")).toHaveCount(2);
  await expect(members.getByRole("button", { name: /Remove/ })).toHaveCount(0);
  await members.getByRole("button", { name: "Show on my profile" }).click();
  await expect(members.getByRole("button", { name: "Hide from my profile" })).toBeVisible();
  expect(await api(login)("GET", `/orgs/${org}/public_members`)).toMatchObject([{ login }]);

  await nav(page).getByRole("link", { name: "Teams" }).click();
  const teams = region(page, "Teams");
  await expect(teams.getByRole("link", { name: "others" })).toHaveCount(0);
  await expect(teams.getByRole("listitem").filter({ hasText: "others" })).toBeVisible();
  await expect(region(page, "New team")).toHaveCount(0);
  await teams.getByRole("link", { name: "readers" }).click();
  await expect(page.getByRole("heading", { name: "readers" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Remove/ })).toHaveCount(0);
  await expect(page.getByLabel("Username")).toHaveCount(0);
  await expect(region(page, "Team settings")).toContainText("Code");
  await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);

  await page.goto(`/org/${org}/settings`);
  await expect(page).toHaveURL(new RegExp(`/org/${org}/settings/members$`));
  await page.goto(`/org/${org}/settings/actions`);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await page.goto(`/org/${org}/settings/hooks`);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await page.goto(`/org/${org}/settings/teams/others`);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  await cleanUp(org, [login]);
});

import { expect, type Page, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { OPERATIONS } from "./seed-operations.ts";
import { aliceRepo } from "./seed-settings.ts";

/**
 * Secrets, Variablen und Runner von Forgejo Actions gegen das echte Forgejo, als alice: an ihrem Repo, in einer
 * Organisation, deren Owner sie ist, und bei ihr selbst. Jeder Test räumt auf, was er anlegt; die Namen sind
 * eindeutig, weil Tests parallel bei alice selbst arbeiten.
 */

const admin = api();

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

async function confirm(page: Page, button: string) {
  await page.getByRole("dialog").getByRole("button", { name: button, exact: true }).click();
}

const unique = (prefix: string) => `${prefix}_${Date.now()}`;

test.use({ storageState: ALICE_STATE });

test("Repo: Secret anlegen, ersetzen, löschen; Variable anlegen, umbenennen, löschen", async ({ page }) => {
  const name = await aliceRepo(admin, "actions");
  const base = `/repos/${SEED.user}/${name}/actions`;
  await page.goto(`/${SEED.user}/${name}/settings/actions`);
  await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
    "href",
    new RegExp(`/${name}/settings/actions$`),
  );

  const secrets = region(page, "Secrets");
  await expect(secrets.getByText("No secrets yet")).toBeVisible();
  await secrets.getByLabel("Name").fill("1BAD");
  await expect(secrets.getByText("Use only letters, digits and underscores")).toBeVisible();
  await secrets.getByLabel("Name").fill("github_token");
  await expect(secrets.getByText("are reserved")).toBeVisible();
  await secrets.getByLabel("Name").fill("deploy_token");
  await secrets.getByLabel("Value").fill("first");
  await secrets.getByRole("button", { name: "Add secret" }).click();
  const row = secrets.getByRole("list", { name: "Secrets" }).getByRole("listitem");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("DEPLOY_TOKEN");
  // Den Wert gibt es nirgends auf der Seite
  await expect(page.getByText("first")).toHaveCount(0);

  await row.getByRole("button", { name: "Replace DEPLOY_TOKEN" }).click();
  await expect(secrets.getByLabel("Name")).toHaveValue("DEPLOY_TOKEN");
  await expect(secrets.getByLabel("Value")).toBeFocused();
  await secrets.getByLabel("Value").fill("second");
  await secrets.getByRole("button", { name: "Replace secret" }).click();
  await expect(secrets.getByLabel("Name")).toHaveValue("");
  await expect(row).toHaveCount(1);

  await row.getByRole("button", { name: "Delete DEPLOY_TOKEN" }).click();
  await confirm(page, "Delete");
  await expect(secrets.getByText("No secrets yet")).toBeVisible();
  expect(await admin("GET", `${base}/secrets`)).toEqual([]);

  const variables = region(page, "Variables");
  await variables.getByRole("button", { name: "Add variable" }).click();
  await variables.getByLabel("Name").fill("ci");
  await expect(variables.getByText("are reserved")).toBeVisible();
  await variables.getByLabel("Name").fill("region");
  await variables.getByLabel("Value").fill("eu-central");
  await variables.getByRole("button", { name: "Add variable" }).click();
  const variable = variables.getByRole("listitem").filter({ hasText: "REGION" });
  await expect(variable).toContainText("eu-central");

  await variable.getByRole("button", { name: "Edit REGION" }).click();
  await variables.getByLabel("Name").fill("ZONE");
  await variables.getByLabel("Value").fill("us-east");
  await variables.getByRole("button", { name: "Save" }).click();
  const renamed = variables.getByRole("listitem").filter({ hasText: "ZONE" });
  await expect(renamed).toContainText("us-east");
  expect(await admin("GET", `${base}/variables/ZONE`)).toMatchObject({ name: "ZONE", data: "us-east" });

  await renamed.getByRole("button", { name: "Delete ZONE" }).click();
  await confirm(page, "Delete");
  await expect(variables.getByText("No variables yet")).toBeVisible();
  await admin("DELETE", `/repos/${SEED.user}/${name}`);
});

test("Repo: Runner registrieren und löschen", async ({ page }) => {
  const name = await aliceRepo(admin, "runners");
  await page.goto(`/${SEED.user}/${name}/settings/actions`);
  const runners = region(page, "Runners");
  await expect(runners.getByText("No runners available")).toBeVisible();

  const runner = `runner-${Date.now()}`;
  await runners.getByRole("button", { name: "Register runner" }).click();
  await runners.getByLabel("Name").fill(runner);
  await runners.getByLabel("Description").fill("Builds for the tests");
  await runners.getByRole("button", { name: "Register", exact: true }).click();
  const registered = runners.getByRole("status");
  await expect(registered).toContainText("Runner registered");
  await expect(registered.locator("pre")).toContainText(/uuid: [0-9a-f-]{36}/);
  await expect(registered.locator("pre")).toContainText(/token: \S{20,}/);

  const row = runners.getByRole("listitem").filter({ hasText: runner });
  await expect(row).toContainText("Offline");
  await expect(row).toContainText("Builds for the tests");
  await row.getByRole("button", { name: `Delete ${runner}` }).click();
  await confirm(page, "Delete");
  await expect(runners.getByText("No runners available")).toBeVisible();
  await admin("DELETE", `/repos/${SEED.user}/${name}`);
});

test("Repo-Admin ohne Besitz: Hinweis mit dem Weg zu Forgejo", async ({ page }) => {
  // alice ist an acme/governance Admin, aber nicht Owner (e2e/seed-settings.ts)
  await page.goto(`/${SEED.org}/governance/settings/actions`);
  await expect(page.getByText("only owners of the repository can manage secrets")).toBeVisible();
  await expect(region(page, "Secrets")).toHaveCount(0);
});

test("Organisation: nur für Owner, Secret anlegen und löschen", async ({ page }) => {
  // acme gehört alice nicht: kein Link und keine Seite
  await page.goto(`/${SEED.org}`);
  await expect(page.getByRole("heading", { name: "Acme Corp" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Settings", exact: true })).toHaveCount(0);
  await page.goto(`/org/${SEED.org}/settings/actions`);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();

  const org = `ops-${Date.now()}`;
  await admin("POST", `/admin/users/${SEED.user}/orgs`, { username: org, visibility: "private" });
  await page.goto(`/${org}`);
  await page.getByRole("main").getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/org/${org}/settings$`));
  await page.getByRole("navigation", { name: "Settings" }).getByRole("link", { name: "Actions" }).click();
  await expect(page).toHaveURL(new RegExp(`/org/${org}/settings/actions$`));
  await expect(page.getByRole("heading", { name: "Organization settings" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
    "href",
    new RegExp(`/org/${org}/settings/actions$`),
  );

  const secrets = region(page, "Secrets");
  await secrets.getByLabel("Name").fill("registry_password");
  await secrets.getByLabel("Value").fill("hunter2");
  await secrets.getByRole("button", { name: "Add secret" }).click();
  await expect(secrets.getByRole("listitem").filter({ hasText: "REGISTRY_PASSWORD" })).toBeVisible();
  expect(await admin("GET", `/orgs/${org}/actions/secrets`)).toMatchObject([{ name: "REGISTRY_PASSWORD" }]);
  await secrets.getByRole("button", { name: "Delete REGISTRY_PASSWORD" }).click();
  await confirm(page, "Delete");
  await expect(secrets.getByText("No secrets yet")).toBeVisible();
  await admin("DELETE", `/orgs/${org}`);
});

test("Eigene Einstellungen: über das Konto-Menü, Variable anlegen und löschen", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/user\/settings$/);
  await expect(page.getByRole("heading", { name: "Your settings" })).toBeVisible();
  await page.getByRole("navigation", { name: "Settings" }).getByRole("link", { name: "Actions" }).click();
  await expect(page).toHaveURL(/\/user\/settings\/actions$/);
  // Aus e2e/seed-operations.ts
  await expect(region(page, "Secrets").getByText(OPERATIONS.secret)).toBeVisible();

  const name = unique("E2E_VAR");
  const variables = region(page, "Variables");
  await variables.getByRole("button", { name: "Add variable" }).click();
  await variables.getByLabel("Name").fill(name);
  await variables.getByLabel("Value").fill("on");
  await variables.getByRole("button", { name: "Add variable" }).click();
  const row = variables.getByRole("listitem").filter({ hasText: name });
  await expect(row).toContainText("on");
  expect(await api(SEED.user)("GET", `/user/actions/variables/${name}`)).toMatchObject({ data: "on" });
  await row.getByRole("button", { name: `Delete ${name}` }).click();
  await confirm(page, "Delete");
  await expect(row).toHaveCount(0);
});

test.describe("ohne Anmeldung", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("führen die eigenen Einstellungen zur Anmeldung", async ({ page }) => {
    await page.goto("/user/settings/actions");
    await expect(page.locator("#user_name")).toBeVisible();
  });
});

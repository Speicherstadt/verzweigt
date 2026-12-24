import { expect, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";

/** Neues Repo anlegen: für sich, für eine Organisation, und was Forgejo ablehnt */

const admin = api();
const unique = () => `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

test.use({ storageState: ALICE_STATE });

test("creates a private repository with first files from the dashboard", async ({ page }) => {
  const name = unique();
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "New repository" }).click();
  await expect(page.getByRole("heading", { name: "New repository" })).toBeVisible();
  await expect(page.getByLabel("Owner")).toHaveValue(SEED.user);
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Description").fill("Made in Verzweigt");
  await page.getByLabel("Private").check();
  await page.getByLabel("Add a README").check();
  await page.getByLabel("License").selectOption("MIT");
  await page.getByLabel(".gitignore").selectOption("Node");
  await page.getByRole("button", { name: "Create repository" }).click();
  await expect(page).toHaveURL(`/${SEED.user}/${name}`);
  for (const file of [".gitignore", "LICENSE", "README.md"])
    await expect(page.getByRole("link", { name: new RegExp(`^${RegExp.escape(file)} `) })).toBeVisible();
  expect(await admin("GET", `/repos/${SEED.user}/${name}`)).toMatchObject({
    private: true,
    description: "Made in Verzweigt",
  });
  await admin("DELETE", `/repos/${SEED.user}/${name}`);
});

test("creates an empty one in an organisation and reports names that don't work", async ({ page }) => {
  const name = unique();
  await admin("POST", `/admin/users/${SEED.user}/repos`, { name });
  await page.goto("/workshop");
  await page.getByRole("link", { name: "New repository" }).click();
  const owner = page.getByLabel("Owner");
  await expect(owner).toHaveValue("workshop");
  // In acme darf alice keine Repos anlegen
  await expect(owner.getByRole("option")).toHaveText([SEED.user, "workshop"]);
  const field = page.getByLabel("Name", { exact: true });
  const create = page.getByRole("button", { name: "Create repository" });
  await field.fill("not allowed");
  await create.click();
  await expect(field).toHaveAccessibleDescription(/letters/i);
  await field.fill("wiki.git");
  await create.click();
  await expect(field).toHaveAccessibleDescription("Forgejo doesn't allow that name.");
  await field.fill(name);
  await owner.selectOption(SEED.user);
  await create.click();
  await expect(field).toHaveAccessibleDescription("This owner already has a repository with that name.");
  await owner.selectOption("workshop");
  await create.click();
  await expect(page).toHaveURL(`/workshop/${name}`);
  await expect(page.getByText("This repository is empty")).toBeVisible();
  await admin("DELETE", `/repos/${SEED.user}/${name}`);
  await admin("DELETE", `/repos/workshop/${name}`);
});

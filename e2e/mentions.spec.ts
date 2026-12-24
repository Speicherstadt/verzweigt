import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { PULLS } from "./seed-pulls.ts";

/** Vorschläge für Personen und Issues im Editor; abgeschickt wird nichts */

test.use({ storageState: ALICE_STATE });

test.beforeEach(async ({ page }) => {
  await page.goto(`/${SEED.org}/${SEED.repo}/issues/1`);
});

test("suggests people after @ and issues after #, chosen with the keyboard", async ({ page }) => {
  const field = page.getByRole("textbox", { name: "New comment" });
  const list = page.getByRole("listbox", { name: "Suggestions" });
  await expect(async () => {
    await field.fill("");
    await field.pressSequentially("Thanks @ali");
    await expect(list.getByRole("option", { name: SEED.user, exact: true })).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await expect(field).toHaveAttribute("aria-activedescendant", /-0$/);
  await expect(page.getByRole("status").filter({ hasText: /suggestions, choose/ })).toHaveCount(1);
  await field.press("Tab");
  await expect(field).toHaveValue(`Thanks @${SEED.user} `);
  await expect(list).toHaveCount(0);

  await field.pressSequentially("see #typo");
  const issue = list.getByRole("option", { name: /#3 ?Typo in the guide/ });
  await expect(issue).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map((violation) => violation.id)).toEqual([]);
  await issue.click();
  await expect(field).toHaveValue(`Thanks @${SEED.user} see #3 `);
  await expect(field).toBeFocused();

  // Schon ausgeschrieben: Enter macht eine neue Zeile
  await field.pressSequentially("#3");
  await expect(list.getByRole("option", { name: /#3/ }).first()).toBeVisible();
  await field.press("Enter");
  await expect(field).toHaveValue(`Thanks @${SEED.user} see #3 #3\n`);
});

test("stays quiet in code, and Escape closes the list but keeps the text", async ({ page }) => {
  const field = page.getByRole("textbox", { name: "New comment" });
  const list = page.getByRole("listbox", { name: "Suggestions" });
  await expect(async () => {
    await field.fill("");
    await field.pressSequentially("#");
    await expect(list).toBeVisible({ timeout: 2_000 });
  }).toPass();
  const first = await field.getAttribute("aria-activedescendant");
  await field.press("ArrowDown");
  await expect(field).not.toHaveAttribute("aria-activedescendant", first ?? "");
  await field.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(field).toHaveValue("#");
  await field.fill("");
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("_serverFn")) asked.push(request.url());
  });
  await field.fill("```\n");
  await field.pressSequentially("@zz");
  await field.fill("");
  await field.pressSequentially("`@zz` mail@zz @ali");
  await expect(list.getByRole("option", { name: SEED.user, exact: true })).toBeVisible();
  expect(asked.length).toBeGreaterThan(0);
  expect(asked.filter((url) => decodeURIComponent(url).includes("zz"))).toEqual([]);
});

test("Escape in the review dialog closes the suggestions first", async ({ page }) => {
  await page.goto(`/${SEED.org}/${SEED.repo}/pulls/${PULLS.greeting.number}/files`);
  const dialog = page.getByRole("dialog");
  await expect(async () => {
    await page.getByRole("button", { name: "Submit review" }).click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  const field = dialog.getByRole("textbox");
  await field.pressSequentially("@ali");
  const list = page.getByRole("listbox", { name: "Suggestions" });
  await expect(list).toBeVisible();
  await field.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(field).toHaveValue("@ali");
  await field.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("the list is not cut off by the review dialog and marks one entry only", async ({ page }) => {
  await page.goto(`/${SEED.org}/${SEED.repo}/pulls/${PULLS.greeting.number}/files`);
  const dialog = page.getByRole("dialog");
  await expect(async () => {
    await page.getByRole("button", { name: "Submit review" }).click();
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await dialog.getByRole("textbox").pressSequentially("a\nb\nc\nd\n#");
  const options = page.getByRole("listbox", { name: "Suggestions" }).getByRole("option");
  await expect(options.first()).toBeVisible();
  const last = (await options.count()) - 1;
  await dialog.getByRole("textbox").press("ArrowUp");
  await expect(options.nth(last)).toHaveAttribute("aria-selected", "true");
  // Wirklich zu sehen, nicht nur im Fenster: An der Stelle liegt der Eintrag obenauf
  const onTop = () =>
    options.nth(last).evaluate((element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    });
  await expect.poll(onTop).toBe(true);
});

test("Enter never inserts from a list that is older than the text", async ({ page }) => {
  const field = page.getByRole("textbox", { name: "New comment" });
  const list = page.getByRole("listbox", { name: "Suggestions" });
  await expect(async () => {
    await field.fill("");
    await field.pressSequentially("@");
    await expect(list).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await page.keyboard.type("zz");
  await page.keyboard.press("Enter");
  await expect(field).toHaveValue("@zz\n");
});

test("stays quiet while an input method composes", async ({ page }) => {
  const field = page.getByRole("textbox", { name: "New comment" });
  await page.waitForLoadState("networkidle");
  await field.pressSequentially("Hi ");
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("_serverFn")) asked.push(request.url());
  });
  const cdp = await page.context().newCDPSession(page);
  for (const text of ["#", "#t", "#ty"]) {
    await cdp.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
    await page.waitForTimeout(300);
  }
  expect(asked).toEqual([]);
  await expect(page.getByRole("listbox", { name: "Suggestions" })).toHaveCount(0);
});

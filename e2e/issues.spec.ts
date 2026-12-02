import { expect, type Page, test } from "@playwright/test";
import { ALICE_STATE } from "./auth.ts";
import { ADMIN } from "./forgejo.ts";
import { FORGEJO_URL } from "./ports.ts";
import { SEED } from "./seed.ts";
import { ISSUES } from "./seed-issues.ts";

/** Issues, Dashboard, Benachrichtigungen und Sterne gegen das echte Forgejo; jeder Test legt eigene Issues an */

const REPO = `/${SEED.org}/${SEED.repo}`;

test.describe("ohne Anmeldung", () => {
  test("Liste und Issue sind lesbar, Kommentieren verlangt die Anmeldung", async ({ page }) => {
    await page.goto(`${REPO}/issues`);
    await expect(page.getByRole("link", { name: ISSUES.crash.title })).toBeVisible();
    await expect(page.getByRole("link", { name: "New issue" })).toHaveCount(0);

    await page.getByRole("link", { name: ISSUES.crash.title }).click();
    await expect(page.getByRole("heading", { name: ISSUES.crash.title })).toBeVisible();
    await expect(page.getByText("I can reproduce this on")).toBeVisible();
    await expect(page.getByText("to comment.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
  });

  test("Filter nach Label, Zustand und Meilenstein", async ({ page }) => {
    await page.goto(`${REPO}/issues?label=bug`);
    await expect(page.getByRole("link", { name: ISSUES.crash.title })).toBeVisible();
    await expect(page.getByRole("link", { name: ISSUES.darkMode.title })).toHaveCount(0);
    await page.getByRole("button", { name: "Remove filter" }).click();
    await expect(page.getByRole("link", { name: ISSUES.darkMode.title })).toBeVisible();

    await page.getByRole("button", { name: /Closed/ }).click();
    await expect(page.getByRole("link", { name: ISSUES.typo.title })).toBeVisible();

    await page.goto(`${REPO}/milestones`);
    await page.getByRole("link", { name: ISSUES.milestone }).click();
    await expect(page.getByRole("link", { name: ISSUES.crash.title })).toBeVisible();
  });

  test("ohne Anmeldung leitet „Neues Issue“ zu Forgejo", async ({ page }) => {
    await page.goto(`${REPO}/issues/new`);
    await expect(page.locator("#user_name")).toBeVisible();
  });
});

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  async function newIssue(page: Page, title: string) {
    await page.goto(`${REPO}/issues`);
    await page.getByRole("link", { name: "New issue" }).click();
    await page.getByLabel("Title").fill(title);
    await page.getByRole("textbox", { name: "Description" }).fill("Steps to reproduce:\n\n1. Open it");
    await page.getByRole("button", { name: "Create issue" }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  }

  test("Issue anlegen, kommentieren, Kommentar bearbeiten, schließen und wieder öffnen", async ({ page }) => {
    const title = `Flaky build ${Date.now()}`;
    await newIssue(page, title);
    await expect(page.getByRole("listitem").filter({ hasText: "Open it" })).toBeVisible();

    const editor = page.getByRole("textbox", { name: "New comment" });
    await editor.fill("First **comment**");
    await page.getByRole("tab", { name: "Preview" }).click();
    await expect(page.getByRole("tabpanel").locator("strong", { hasText: "comment" })).toBeVisible();
    await page.getByRole("tab", { name: "Write" }).click();
    await page.getByRole("button", { name: "Comment", exact: true }).click();
    await expect(page.locator("article").filter({ hasText: "First comment" })).toBeVisible();

    await page
      .locator("article")
      .filter({ hasText: "First comment" })
      .getByRole("button", { name: "Edit comment" })
      .click();
    await page.getByRole("textbox", { name: "Edit comment" }).fill("Edited comment");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("article").filter({ hasText: "Edited comment" })).toBeVisible();

    await editor.fill("Fixed on main");
    await page.getByRole("button", { name: "Close with comment" }).click();
    await expect(page.getByText("closed this issue")).toBeVisible();
    await expect(page.locator("header").getByText("Closed", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Reopen issue" }).click();
    await expect(page.getByText("reopened this issue")).toBeVisible();
  });

  test("Titel, Labels und Meilenstein setzen", async ({ page }) => {
    const title = `Slow search ${Date.now()}`;
    await newIssue(page, title);

    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("textbox", { name: "Title" }).fill(`${title} (renamed)`);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("heading", { name: `${title} (renamed)` })).toBeVisible();
    await expect(page.getByText(/changed the title from/)).toBeVisible();

    await page.getByRole("button", { name: "Edit labels" }).click();
    await page.getByRole("button", { name: "bug" }).click();
    await expect(page.getByRole("button", { name: "bug" })).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(page.getByText("added the label")).toBeVisible();

    await page.getByRole("button", { name: "Edit milestone" }).click();
    await page.getByRole("button", { name: ISSUES.milestone }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByText(`added this to the ${ISSUES.milestone} milestone`)).toBeVisible();

    await page.goto(`${REPO}/issues?label=bug`);
    await expect(page.getByRole("link", { name: `${title} (renamed)` })).toBeVisible();
  });

  test("Meine Issues zeigen, was alice eröffnet hat", async ({ page }) => {
    await page.goto("/issues");
    await expect(page.getByRole("link", { name: ISSUES.darkMode.title })).toBeVisible();
    await expect(page.getByText(`${SEED.org}/${SEED.repo}`).first()).toBeVisible();
    await page.getByRole("link", { name: "Assigned" }).click();
    await expect(page.getByText("No issues")).toBeVisible();
  });

  test("Dashboard mit Aktivität und eigenen Repos", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("opened issue").first()).toBeVisible();
    // Der Feed zeigt die neuesten 20 Einträge; welche das sind, hängt von früheren Tests ab
    await expect(page.getByRole("link", { name: new RegExp(`${SEED.org}/${SEED.repo}#\\d+`) }).first()).toBeVisible();
    await page.getByRole("link", { name: "Explore" }).click();
    await expect(page).toHaveURL(/\/explore$/);
  });

  test("Benachrichtigung lesen", async ({ page }) => {
    // alice eröffnet ein Issue, der Administrator antwortet über die API: alice bekommt eine Benachrichtigung
    const title = `Question ${Date.now()}`;
    await newIssue(page, title);
    const number = page.url().split("/").at(-1);
    const reply = await fetch(`${FORGEJO_URL}/api/v1/repos/${SEED.org}/${SEED.repo}/issues/${number}/comments`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${ADMIN.username}:${ADMIN.password}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ body: "Answered." }),
    });
    expect(reply.status).toBe(201);

    // Forgejo legt Benachrichtigungen in einer Warteschlange an; bis dahin neu laden
    await expect(async () => {
      await page.goto("/notifications");
      await expect(page.getByRole("link", { name: title })).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 30_000 });
    await expect(page.getByRole("link", { name: /Notifications.*unread/ })).toBeVisible();
    await page.getByRole("link", { name: title }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await page.goto("/notifications");
    await expect(page.getByRole("link", { name: title })).toHaveCount(0);
    await page.getByRole("link", { name: "All", exact: true }).click();
    await expect(page.getByRole("link", { name: title })).toBeVisible();
  });

  test("Stern setzen und wieder entfernen, beobachten", async ({ page }) => {
    await page.goto(`/${SEED.org}/${SEED.mirror}`);
    const star = page.getByRole("button", { name: /^Star/ });
    await expect(star).toHaveAttribute("aria-pressed", "false");
    await star.click();
    await expect(star).toHaveAttribute("aria-pressed", "true");
    await expect(star).toContainText("1");
    await star.click();
    await expect(star).toHaveAttribute("aria-pressed", "false");

    const watch = page.getByRole("button", { name: "Watch" });
    const before = await watch.getAttribute("aria-pressed");
    await watch.click();
    await expect(watch).not.toHaveAttribute("aria-pressed", before ?? "");
    await watch.click();
    await expect(watch).toHaveAttribute("aria-pressed", before ?? "");
  });
});

import { expect, test } from "@playwright/test";
import { ALICE_STATE } from "./auth.ts";
import { ADMIN } from "./forgejo.ts";
import { FORGEJO_URL, NO_LOGIN_URL } from "./ports.ts";
import { SEED } from "./seed.ts";
import { ISSUES } from "./seed-issues.ts";

/** Rechte und Sonderfälle der Issues, wie Forgejo sie prüft; jeder Test legt eigene Daten über die API an */

const REPO = `/${SEED.org}/${SEED.repo}`;
const basic = `Basic ${Buffer.from(`${ADMIN.username}:${ADMIN.password}`).toString("base64")}`;

async function api<T = unknown>(method: string, path: string, body?: unknown, sudo?: string): Promise<T> {
  const response = await fetch(`${FORGEJO_URL}/api/v1${path}`, {
    method,
    headers: { Authorization: basic, "Content-Type": "application/json", ...(sudo ? { Sudo: sudo } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  test("archiviertes Repo: kein Formular zum Kommentieren, Schließen oder Bearbeiten", async ({ page }) => {
    const name = `archived-${Date.now()}`;
    await api("POST", `/orgs/${SEED.org}/repos`, { name, auto_init: true });
    await api("PUT", `/repos/${SEED.org}/${name}/collaborators/${SEED.user}`, { permission: "write" });
    const issue = await api<{ number: number }>(
      "POST",
      `/repos/${SEED.org}/${name}/issues`,
      { title: "Issue in an archived repo", body: "Body" },
      SEED.user,
    );
    await api("PATCH", `/repos/${SEED.org}/${name}`, { archived: true });
    // Forgejo lehnt Kommentare in archivierten Repos ab (mustNotBeArchived in routers/api/v1/api.go)
    await expect(
      api("POST", `/repos/${SEED.org}/${name}/issues/${issue.number}/comments`, { body: "x" }, SEED.user),
    ).rejects.toThrow(/423|403/);

    await page.goto(`/${SEED.org}/${name}/issues/${issue.number}`);
    await expect(page.getByRole("heading", { name: "Issue in an archived repo" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "New comment" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Close issue/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
  });

  test("gesperrtes Issue: wer es ohne Schreibrecht eröffnet hat, sieht keinen Knopf zum Bearbeiten", async ({
    page,
  }) => {
    // alice darf acme/secret nur lesen (e2e/seed-issues.ts)
    const repo = `/repos/${SEED.org}/${SEED.private}`;
    const issue = await api<{ number: number }>(
      "POST",
      `${repo}/issues`,
      { title: `Locked by maintainers ${Date.now()}`, body: "Original text" },
      SEED.user,
    );
    await api("PUT", `${repo}/issues/${issue.number}/lock`, { reason: "off-topic" });
    // Forgejo lehnt das Bearbeiten ab (ReqEditIssue in routers/api/v1/permissions/req_edit_issue.go)
    await expect(api("PATCH", `${repo}/issues/${issue.number}`, { title: "Renamed" }, SEED.user)).rejects.toThrow(
      /403/,
    );

    await page.goto(`/${SEED.org}/${SEED.private}/issues/${issue.number}`);
    await expect(page.getByText("Original text")).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Edit comment" })).toHaveCount(0);
  });

  test("neues Issue erscheint danach in der Liste des Repos", async ({ page }) => {
    const title = `Fresh issue ${Date.now()}`;
    await page.goto(`${REPO}/issues`);
    await expect(page.getByRole("link", { name: ISSUES.crash.title })).toBeVisible();
    await page.getByRole("link", { name: "New issue" }).click();
    await page.getByLabel("Title").fill(title);
    await page.getByRole("button", { name: "Create issue" }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await page.locator(`main a[href="${REPO}/issues"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${REPO}/issues$`));
    await expect(page.getByRole("link", { name: title })).toBeVisible({ timeout: 5000 });
  });
});

test("Meilenstein mit Komma im Titel filtert die Liste", async ({ page }) => {
  // Eigenes Repo, damit die Liste von showcase nicht mit jedem Lauf wächst
  const name = `milestone-comma-${Date.now()}`;
  await api("POST", `/orgs/${SEED.org}/repos`, { name, auto_init: true });
  const title = "Sprint 3, June";
  const milestone = await api<{ id: number }>("POST", `/repos/${SEED.org}/${name}/milestones`, { title });
  await api("POST", `/repos/${SEED.org}/${name}/issues`, { title: "In the sprint", milestone: milestone.id });
  await api("POST", `/repos/${SEED.org}/${name}/issues`, { title: "Outside the sprint" });

  await page.goto(`/${SEED.org}/${name}/milestones`);
  await page.getByRole("link", { name: title }).click();
  await expect(page.getByRole("link", { name: "In the sprint" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Outside the sprint" })).toHaveCount(0);
});

test("unbekannter Meilenstein ergibt eine leere Liste statt aller Issues", async ({ page }) => {
  await page.goto(`${REPO}/issues?milestone=${encodeURIComponent("No such milestone")}`);
  await expect(page.getByRole("link", { name: ISSUES.crash.title })).toHaveCount(0);
});

test.describe("ohne eingerichtete Anmeldung (ohne OAuth2-App)", () => {
  test("Issue zeigt keinen Link zur Anmeldung", async ({ page }) => {
    await page.goto(`${NO_LOGIN_URL}${REPO}/issues/${ISSUES.crash.number}`);
    await expect(page.getByRole("heading", { name: ISSUES.crash.title })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);
  });

  test("Seiten nur mit Anmeldung gibt es nicht", async ({ page }) => {
    for (const path of ["/issues", "/notifications", `${REPO}/issues/new`]) {
      const response = await page.goto(`${NO_LOGIN_URL}${path}`);
      expect(response?.status(), path).toBe(404);
    }
  });
});

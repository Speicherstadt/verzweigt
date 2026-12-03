import { expect, test } from "@playwright/test";
import { bigDiffSha } from "./data.ts";
import { FORGEJO_URL, NO_LOGIN_URL } from "./ports.ts";
import { SEED } from "./seed.ts";

/** Die Seiten aus Phase 1 gegen das echte Forgejo mit den Testdaten aus e2e/seed.ts */

test("Erkunden listet die öffentlichen Repos, Suche steht in der URL", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Explore" })).toBeVisible();
  await expect(page.getByRole("link", { name: /acme\/showcase\b/ }).first()).toBeVisible();
  await expect(page.getByText(SEED.private)).toHaveCount(0);
  await page.getByRole("searchbox").fill("dotfiles");
  await page.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/q=dotfiles/);
  await expect(page.getByRole("link", { name: /alice\/dotfiles/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /acme\/showcase\b/ })).toHaveCount(0);
});

test("Organisation mit Profil und Repos", async ({ page }) => {
  await page.goto("/acme");
  await expect(page.getByRole("heading", { level: 1, name: "Acme Corp" })).toBeVisible();
  await expect(page.getByText("Organization")).toBeVisible();
  await expect(page.getByRole("link", { name: /showcase-mirror/ })).toBeVisible();
});

test("Repo-Übersicht mit Dateien, README, Über und letzten Commits; Navigation ohne Neuladen", async ({ page }) => {
  await page.goto("/acme/showcase");
  await expect(page.getByRole("heading", { level: 1 }).first()).toContainText("showcase");
  await expect(page.getByRole("link", { name: /^README\.md\b/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Getting started" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "About" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Latest commits" })).toBeVisible();
  // README-Links zeigen auf Verzweigt, Bilder auf /raw
  await expect(page.locator(".markdown a", { hasText: "guide" })).toHaveAttribute(
    "href",
    /\/acme\/showcase\/blob\/main\/docs\/guide\.md$/,
  );
  await expect(page.locator(".markdown img").first()).toHaveAttribute("src", /\/acme\/showcase\/raw\/main\/logo\.png$/);
  await page.evaluate(() => {
    (window as unknown as { marker: boolean }).marker = true;
  });
  await page.getByRole("link", { name: /^src\b/ }).click();
  await expect(page).toHaveURL(/\/acme\/showcase\/tree\/main\/src$/);
  await expect(page.getByRole("link", { name: /^main\.ts\b/ })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { marker?: boolean }).marker)).toBe(true);
});

test("Großer Ordner wird virtualisiert", async ({ page }) => {
  await page.goto("/acme/showcase/tree/main/many");
  await expect(page.getByRole("link", { name: /^file-000\.txt\b/ })).toBeVisible();
  const rendered = await page.getByRole("link", { name: /^file-\d+\.txt\b/ }).count();
  expect(rendered).toBeLessThan(SEED.manyFiles);
  await page.mouse.wheel(0, 20_000);
  await expect(page.getByRole("link", { name: /^file-249\.txt\b/ })).toBeVisible();
});

test("Datei mit Highlighting und Zeilenbereich", async ({ page }) => {
  await page.goto("/acme/showcase/blob/main/src/main.ts#L3-L5");
  await expect(page.locator("#L3")).toHaveAttribute("data-selected", "true");
  await expect(page.locator("#L5")).toHaveAttribute("data-selected", "true");
  await expect(page.locator("#L6")).not.toHaveAttribute("data-selected", "true");
  await expect(page.locator(".code-line span[style*='--shiki-light']").first()).toBeVisible();
  // Der Anker füllt die Nummernspalte in voller Breite; die Zeilenhöhe bleibt 20 px (DESIGN.md, Barrierefreiheit)
  const anchor = await page.getByRole("link", { name: "Line 7" }).boundingBox();
  const cell = await page.locator("#L7 > td").first().boundingBox();
  expect(anchor?.width).toBe(cell?.width);
  expect(anchor?.height).toBe(20);
  await page.getByRole("link", { name: "Line 7" }).click();
  await expect(page).toHaveURL(/#L7$/);
  await page.getByRole("link", { name: "Line 9" }).click({ modifiers: ["Shift"] });
  await expect(page).toHaveURL(/#L7-L9$/);
});

test("Rohdatei und Download über Verzweigt mit Sandbox-CSP", async ({ request }) => {
  const raw = await request.get("/acme/showcase/raw/main/src/main.ts");
  expect(raw.status()).toBe(200);
  expect(raw.headers()["content-type"]).toContain("text/plain");
  expect(raw.headers()["content-security-policy"]).toContain("sandbox");
  expect(await raw.text()).toContain("export function main");
  const download = await request.get("/acme/showcase/raw/main/data/archive.bin?download=1");
  expect(download.headers()["content-disposition"]).toContain('attachment; filename="archive.bin"');
});

test("Rohdatei: Pfad mit .. verlässt das Repo nicht", async ({ request }) => {
  // Kodierte Schrägstriche kommen im Splat als „/“ an; „..“ darf den Pfad der Forgejo-API nicht verlassen. Git kennt
  // keine Pfade mit „..“, Forgejo antwortet für /acme/showcase/raw/branch/main/../… mit 404.
  const outside = await request.get("/acme/showcase/raw/main/..%2F..%2F..%2F..%2Fversion");
  expect(outside.status()).toBe(404);
  expect(await outside.text()).not.toContain("version");
});

test("Binär- und große Dateien bieten den Download an", async ({ page }) => {
  await page.goto("/acme/showcase/blob/main/data/archive.bin");
  await expect(page.getByText("Binary file")).toBeVisible();
  await page.goto("/acme/showcase/blob/main/data/large.txt");
  await expect(page.getByText("Large file")).toBeVisible();
  await expect(page.getByRole("link", { name: "Download" }).last()).toHaveAttribute("href", /download=1/);
});

test("Branch mit Schrägstrich über die Ref-Auswahl", async ({ page }) => {
  await page.goto("/acme/showcase/tree/main");
  await page.getByRole("button", { name: /Switch branch or tag/ }).click();
  await page.getByPlaceholder("Find a branch or tag…").fill("nested");
  await page.getByRole("option", { name: SEED.branch }).click();
  await expect(page).toHaveURL(new RegExp(`/tree/${SEED.branch}$`));
  await expect(page.getByRole("link", { name: /^feature\b/ })).toBeVisible();
  await page.goto(`/acme/showcase/blob/${SEED.branch}/feature/notes.md`);
  await expect(page.getByRole("heading", { name: "Notes" })).toBeVisible();
});

test("Verlauf mit Tagen und Seiten", async ({ page }) => {
  await page.goto("/acme/showcase/commits/main");
  await expect(page.getByRole("link", { name: "Changelog: entry 60" })).toBeVisible();
  await expect(page.getByText(/Page 1 of \d/)).toBeVisible();
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("link", { name: "Changelog: entry 60" })).toHaveCount(0);
});

test("Verlauf einer Datei", async ({ page }) => {
  await page.goto("/acme/showcase/commits/main/src/main.ts");
  await expect(page.getByRole("link", { name: "Add sources, docs and assets" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Changelog/ })).toHaveCount(0);
});

test("Commit mit großem Diff: eingeklappt, aufklappbar, geteilt", async ({ page }) => {
  await page.goto(`/acme/showcase/commit/${await bigDiffSha()}`);
  await expect(page.getByRole("heading", { name: "Regenerate fixtures" })).toBeVisible();
  await expect(page.getByText(`${SEED.bigDiffFiles} files changed`)).toBeVisible();
  const expand = page.getByRole("button", { name: "Expand file" }).first();
  await expand.click();
  await expect(page.locator(".diff-tailwindcss-wrapper").first()).toBeVisible();
  await page.getByRole("link", { name: "Split" }).click();
  await expect(page).toHaveURL(/view=split/);
});

test("Releases mit Notizen und Anhang", async ({ page }) => {
  await page.goto("/acme/showcase/releases");
  await expect(page.getByRole("heading", { name: "Version 1.1.0" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Version 1.0.0" })).toBeVisible();
  await expect(page.getByRole("link", { name: "checksums.txt" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Highlights" })).toBeVisible();
});

test("„In Forgejo öffnen“ steht einmal je Seite, im Kopf, mit dem Ziel der Unterseite", async ({ page }) => {
  const sha = await bigDiffSha();
  const repo = `${FORGEJO_URL}/acme/showcase`;
  const pages: [string, string][] = [
    ["/acme/showcase", repo],
    ["/acme/showcase/tree/main/src", `${repo}/src/branch/main/src`],
    ["/acme/showcase/tree/v1.0.0", `${repo}/src/tag/v1.0.0`],
    [`/acme/showcase/blob/${SEED.branch}/feature/notes.md`, `${repo}/src/branch/feature/nested-name/feature/notes.md`],
    ["/acme/showcase/commits/main/src/main.ts", `${repo}/commits/branch/main/src/main.ts`],
    [`/acme/showcase/commit/${sha}`, `${repo}/commit/${sha}`],
    ["/acme/showcase/releases", `${repo}/releases`],
  ];
  for (const [path, target] of pages) {
    await page.goto(path);
    const links = page.getByRole("link", { name: "Open in Forgejo" });
    await expect(links, path).toHaveCount(1);
    await expect(links, path).toHaveAttribute("href", target);
    await expect(page.locator("header").getByRole("link", { name: "Open in Forgejo" }), path).toBeVisible();
  }
  // Auch nach einem Wechsel ohne Neuladen zeigt der Kopf auf die neue Seite
  await page.getByRole("link", { name: "Code", exact: true }).click();
  await page.getByRole("link", { name: /^src\b/ }).click();
  await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
    "href",
    `${repo}/src/branch/main/src`,
  );
});

test("Hinweis-Kasten im README auch ohne Render-Token (marked)", async ({ page }) => {
  await page.goto(`${NO_LOGIN_URL}/acme/showcase`);
  const note = page.locator(".markdown blockquote.attention-note");
  await expect(note.locator(".attention-title")).toHaveText("Note");
  await expect(note).toContainText("Rendered by Forgejo, sanitized by Verzweigt.");
  await expect(note).not.toContainText("[!NOTE]");
});

test("Mirror zeigt Kennzeichen und Quelle", async ({ page }) => {
  await page.goto("/acme/showcase-mirror");
  await expect(page.getByText("Mirror", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /showcase\.git/ })).toBeVisible();
});

test("Leeres Repo, privates Repo und Unbekanntes", async ({ page }) => {
  await page.goto("/acme/empty");
  await expect(page.getByText("This repository is empty")).toBeVisible();
  const secret = await page.goto("/acme/secret");
  expect(secret?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
  const missing = await page.goto("/acme/showcase/blob/main/nope.txt");
  expect(missing?.status()).toBe(404);
});

test("Sprache und Darstellung umschalten", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("menuitemradio", { name: "Deutsch" }).click();
  await expect(page.getByRole("heading", { name: "Erkunden" })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
});

test("Befehlspalette findet Repos", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByPlaceholder(/Search repositories/).fill("dotfiles");
  await page.getByRole("option", { name: /alice\/dotfiles/ }).click();
  await expect(page).toHaveURL(/\/alice\/dotfiles$/);
});

test("Strikte CSP mit Nonce", async ({ request }) => {
  const response = await request.get("/");
  const csp = response.headers()["content-security-policy"] ?? "";
  expect(csp).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(csp).toContain("frame-ancestors 'none'");
});

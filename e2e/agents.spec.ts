import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { ALICE_STATE } from "./auth.ts";
import { FORGEJO_URL } from "./ports.ts";

/**
 * „Agenten verbinden“ (/user/settings/agents) als alice: Skill und MCP-Konfiguration mit der URL der Instanz, das
 * vorausgefüllte Token-Formular in Forgejo, und kein Token in dem, was Verzweigt ausliefert.
 */

test.use({ storageState: ALICE_STATE });

const panel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Ein Token von Forgejo: 40 Zeichen hex (models/auth/access_token.go), bei OAuth2 ein JWT */
const TOKEN_PATTERNS = [/\b[0-9a-f]{40}\b/, /eyJ[\w-]+\.[\w-]+\.[\w-]+/];

test("zeigt Skill und MCP-Konfiguration mit der URL der Instanz", async ({ page }) => {
  await page.goto("/user/settings/agents");
  await expect(page.getByRole("heading", { name: "Connect agents" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
    "href",
    `${FORGEJO_URL}/user/settings/applications`,
  );

  const skill = panel(page, "2. Skill for agents with a shell");
  await expect(skill.locator("pre")).toContainText(`${FORGEJO_URL}/api/v1`);
  await expect(skill.locator("pre")).toContainText('-H "Authorization: token $FORGEJO_TOKEN"');
  await expect(skill.locator("pre")).toContainText(`${FORGEJO_URL}/api/swagger`);
  const downloading = page.waitForEvent("download");
  await skill.getByRole("link", { name: "Download" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("SKILL.md");
  const file = await readFile(await download.path(), "utf8");
  expect(file).toMatch(/^---\nname: forgejo\n/);
  expect(file).toContain(`${FORGEJO_URL}/api/v1`);

  const mcp = panel(page, "Or: MCP server for clients without a shell");
  const config = JSON.parse((await mcp.locator("pre").first().textContent()) ?? "");
  expect(config.mcpServers.forgejo.args).toEqual(["--transport", "stdio", "--url", FORGEJO_URL]);
  await expect(mcp.getByRole("button", { name: "Copy MCP configuration" })).toBeVisible();
});

test("öffnet das Formular für ein Token in Forgejo mit den empfohlenen Scopes", async ({ page }) => {
  await page.goto("/user/settings/agents");
  const link = page.getByRole("link", { name: "Create token in Forgejo" });
  await expect(link).toHaveAttribute("href", new RegExp(`^${FORGEJO_URL}/user/settings/applications/tokens/new\\?`));
  await link.click();
  await page.waitForURL((url) => url.origin === FORGEJO_URL);
  // alice ist aus auth.setup.ts auch in Forgejo angemeldet; das Formular wählt die Scopes vor
  // (templates/user/settings/access_token_edit.tmpl), angelegt wird hier nichts
  await expect(page.locator("#name")).toHaveValue("agent");
  await expect(page.locator("#access-token-scope-repository")).toHaveValue("write:repository");
  await expect(page.locator("#access-token-scope-issue")).toHaveValue("write:issue");
  await expect(page.locator("#access-token-scope-user")).toHaveValue("read:user");
  // Admin bietet Forgejo nur Admins der Instanz an; eine andere Kategorie bleibt ohne Zugriff
  await expect(page.locator("#access-token-scope-organization")).toHaveValue("");
});

test("liefert kein Token aus, weder im HTML noch in den Antworten der Server-Funktionen", async ({ page }) => {
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (
      url.origin !== FORGEJO_URL &&
      (response.request().resourceType() === "document" || url.pathname.includes("/_serverFn/"))
    )
      bodies.push(response.text().catch(() => ""));
  });
  await page.goto("/user/settings/agents");
  await page.waitForLoadState("networkidle");
  // Ein Wechsel innerhalb der Einstellungen lädt über Server-Funktionen nach
  await page.getByRole("link", { name: "Actions" }).click();
  await page.getByRole("link", { name: "Agents" }).click();
  await expect(page.getByRole("heading", { name: "Connect agents" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const texts = await Promise.all(bodies);
  expect(texts.length).toBeGreaterThan(0);
  for (const text of texts) for (const pattern of TOKEN_PATTERNS) expect(text).not.toMatch(pattern);
});

test.describe("ohne Anmeldung", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("führt zur Anmeldung", async ({ page }) => {
    await page.goto("/user/settings/agents");
    await expect(page.locator("#user_name")).toBeVisible();
  });
});

import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { ADMIN } from "./forgejo.ts";
import { SEED } from "./seed.ts";
import { writeFile } from "./seed-pulls.ts";

/**
 * Reaktionen an Issues, Pull Requests und Kommentaren, Kommentare löschen; gegen das echte Forgejo. Jeder Test legt
 * ein eigenes öffentliches Repo von alice an und löscht es am Ende; die Seeds bleiben unberührt.
 */

const admin = api();
const alice = api(SEED.user);
/** Repos dieses Workers, die afterAll löscht */
const created: string[] = [];

test.afterAll(async () => {
  await Promise.all(created.map((repo) => admin("DELETE", repo).catch(() => undefined)));
});

/** Öffentliches Repo von alice mit README; der Pfad für die API */
async function newRepo(name: string): Promise<string> {
  await admin("POST", `/admin/users/${SEED.user}/repos`, { name, auto_init: true });
  const repo = `/repos/${SEED.user}/${name}`;
  created.push(repo);
  return repo;
}

type Fixture = { name: string; repo: string; number: number; adminComment: number; aliceComment: number };

/** Repo mit Issue von alice, je einem Kommentar von admin und alice und zwei Reaktionen des Administrators */
async function fixture(prefix: string): Promise<Fixture> {
  const name = `${prefix}-${Date.now()}`;
  const repo = await newRepo(name);
  const { number } = await alice<{ number: number }>("POST", `${repo}/issues`, {
    title: "Reactions please",
    body: "The issue text",
  });
  const adminComment = await admin<{ id: number }>("POST", `${repo}/issues/${number}/comments`, {
    body: "Comment by admin",
  });
  const aliceComment = await alice<{ id: number }>("POST", `${repo}/issues/${number}/comments`, {
    body: "Comment by alice",
  });
  await admin("POST", `${repo}/issues/${number}/reactions`, { content: "heart" });
  await admin("POST", `${repo}/issues/comments/${adminComment.id}/reactions`, { content: "+1" });
  return { name, repo, number, adminComment: adminComment.id, aliceComment: aliceComment.id };
}

const card = (page: Page, text: string) => page.locator("article").filter({ hasText: text });

async function violations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

/** axe in beiden Farbschemata; das Schema vor dem Laden, sonst misst axe mitten im Farbwechsel der Knöpfe */
async function axeBothSchemes(page: Page, path: string, prepare: () => Promise<void>) {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await prepare();
    expect(await violations(page)).toEqual([]);
  }
}

test("ohne Anmeldung: Reaktionen mit Namen im Tooltip, ohne Knöpfe", async ({ page }) => {
  const data = await fixture("reactions-anon");
  const path = `/${SEED.user}/${data.name}/issues/${data.number}`;
  await page.goto(path);
  const heart = card(page, "The issue text").getByTitle(`${ADMIN.username} reacted with :heart:`);
  await expect(heart).toHaveText(/1/);
  await expect(card(page, "Comment by admin").getByTitle(`${ADMIN.username} reacted with :+1:`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Add reaction" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /reacted with/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete comment" })).toHaveCount(0);
  await axeBothSchemes(page, path, () => expect(heart).toBeVisible());
});

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  test("Reaktion umschalten und über die Auswahl mit der Tastatur setzen", async ({ page }) => {
    const data = await fixture("reactions");
    await page.goto(`/${SEED.user}/${data.name}/issues/${data.number}`);

    const issueCard = card(page, "The issue text");
    const heart = issueCard.getByRole("button", { name: /reacted with :heart:/ });
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "true");
    await expect(heart).toHaveText(/2/);
    await expect(heart).toHaveAttribute("title", `${ADMIN.username}, ${SEED.user} reacted with :heart:`);
    const reactions = await admin<{ content: string; user: { login: string } }[]>(
      "GET",
      `${data.repo}/issues/${data.number}/reactions`,
    );
    expect(reactions.map((r) => `${r.user.login}:${r.content}`)).toContain(`${SEED.user}:heart`);

    await heart.click();
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await expect(heart).toHaveText(/1/);

    // Auswahl am Kommentar mit der Tastatur: Knopf, Enter, erste Reaktion (:+1:) mit Enter
    const commentCard = card(page, "Comment by admin");
    await commentCard.getByRole("button", { name: "Add reaction" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: ":+1:", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    const thumbs = commentCard.getByRole("button", { name: /reacted with :\+1:/ });
    await expect(thumbs).toHaveAttribute("aria-pressed", "true");
    await expect(thumbs).toHaveText(/2/);
  });

  test("axe hell und dunkel: eigene Reaktion hervorgehoben, Auswahl offen", async ({ page }) => {
    const data = await fixture("reactions-axe");
    await alice("POST", `${data.repo}/issues/${data.number}/reactions`, { content: "heart" });
    await axeBothSchemes(page, `/${SEED.user}/${data.name}/issues/${data.number}`, async () => {
      const heart = card(page, "The issue text").getByRole("button", { name: /reacted with :heart:/ });
      await expect(heart).toHaveAttribute("aria-pressed", "true");
      await card(page, "Comment by admin").getByRole("button", { name: "Add reaction" }).click();
      await expect(page.getByRole("button", { name: ":+1:", exact: true })).toBeVisible();
    });
  });

  test("eigenen Kommentar löschen; ist er schon weg, eine Meldung", async ({ page }) => {
    const data = await fixture("delete-comment");
    await page.goto(`/${SEED.user}/${data.name}/issues/${data.number}`);

    await card(page, "Comment by alice").getByRole("button", { name: "Delete comment" }).click();
    const dialog = page.getByRole("dialog", { name: "Delete comment?" });
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(card(page, "Comment by alice")).toHaveCount(0);
    await expect(admin("GET", `${data.repo}/issues/comments/${data.aliceComment}`)).rejects.toThrow(/404/);

    // Der Kommentar des Administrators verschwindet in Forgejo, bevor alice bestätigt
    await card(page, "Comment by admin").getByRole("button", { name: "Delete comment" }).click();
    await admin("DELETE", `${data.repo}/issues/comments/${data.adminComment}`);
    await page.getByRole("dialog", { name: "Delete comment?" }).getByRole("button", { name: "Delete" }).click();
    await expect(card(page, "Comment by admin").getByRole("alert")).toHaveText("It no longer exists.");
  });

  test("Pull Request: Reaktion am Text und Zeilenkommentar eines Reviews löschen", async ({ page }) => {
    const name = `reactions-pull-${Date.now()}`;
    const repo = await newRepo(name);
    const head = await writeFile(admin, {
      repo,
      branch: "topic",
      from: "main",
      path: "notes.md",
      content: "One\nTwo\n",
      message: "Add notes",
    });
    const pull = await alice<{ number: number }>("POST", `${repo}/pulls`, {
      title: "Pull with a line comment",
      body: "Pull text",
      head: "topic",
      base: "main",
    });
    const review = await alice<{ id: number }>("POST", `${repo}/pulls/${pull.number}/reviews`, {
      event: "COMMENT",
      body: "Review text",
      commit_id: head,
      comments: [{ path: "notes.md", body: "Line note by alice", new_position: 2 }],
    });

    await page.goto(`/${SEED.user}/${name}/pulls/${pull.number}`);
    await card(page, "Pull text").getByRole("button", { name: "Add reaction" }).click();
    await page.getByRole("button", { name: ":rocket:", exact: true }).click();
    await expect(card(page, "Pull text").getByRole("button", { name: /reacted with :rocket:/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await card(page, "Line note by alice").getByRole("button", { name: "Delete comment" }).click();
    await page.getByRole("dialog", { name: "Delete comment?" }).getByRole("button", { name: "Delete" }).click();
    await expect(card(page, "Line note by alice")).toHaveCount(0);
    const comments = await admin<unknown[]>("GET", `${repo}/pulls/${pull.number}/reviews/${review.id}/comments`);
    expect(comments).toEqual([]);
  });
});

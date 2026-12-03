import { expect, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { PULLS, writeFile } from "./seed-pulls.ts";

/** Pull Requests gegen das echte Forgejo: Lesen ohne Anmeldung, Review und Merge als alice an eigenen Daten */

const REPO = `/${SEED.org}/${SEED.repo}`;
const admin = api();

/**
 * Neuer Pull Request des Administrators mit einer neuen Datei; wartet, bis Forgejo ihn mergeable meldet. Ziel ist ein
 * eigener Branch von main, damit ein Merge die Commit-Liste von main nicht verschiebt (andere Tests zählen sie).
 * Danach prüft Forgejo ihn meist noch einmal, wenn es die Pushs der beiden neuen Branches aus seiner Warteschlange
 * abarbeitet; bis dahin ist `mergeable` kurz false. Die Seite lädt dann nach (pullIsSettling), Tests warten darauf.
 */
async function newPull(title: string): Promise<number> {
  return (await newPullWithBranch(title)).number;
}

async function newPullWithBranch(title: string): Promise<{ number: number; branch: string }> {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const branch = `e2e/${stamp}`;
  const base = `e2e/target-${stamp}`;
  await admin("POST", `/repos/${SEED.org}/${SEED.repo}/branches`, { new_branch_name: base, old_ref_name: "main" });
  await writeFile(admin, {
    branch,
    from: "main",
    path: `notes/${stamp}.md`,
    content: "# Notes\n\nFirst line.\nSecond line.\n",
    message: `Add notes ${stamp}`,
  });
  const pull = await admin<{ number: number }>("POST", `/repos/${SEED.org}/${SEED.repo}/pulls`, {
    title,
    head: branch,
    base,
  });
  await expect(async () => {
    const current = await admin<{ mergeable: boolean }>("GET", `/repos/${SEED.org}/${SEED.repo}/pulls/${pull.number}`);
    expect(current.mergeable).toBe(true);
  }).toPass({ timeout: 30_000 });
  return { number: pull.number, branch };
}

test.describe("ohne Anmeldung", () => {
  test("Liste mit offenen und gemergten Pull Requests", async ({ page }) => {
    await page.goto(REPO);
    await page.getByRole("link", { name: /Pull requests/ }).click();
    await expect(page).toHaveURL(new RegExp(`${REPO}/pulls$`));
    // Andere Tests legen Pull Requests an; gesucht wird, damit die Testdaten nicht von der ersten Seite rutschen
    await page.goto(`${REPO}/pulls?q=${encodeURIComponent(PULLS.greeting.title)}`);
    await expect(page.getByRole("link", { name: PULLS.greeting.title })).toBeVisible();
    await page.goto(`${REPO}/pulls?q=${encodeURIComponent(PULLS.conflict.title)}`);
    await expect(page.getByRole("link", { name: PULLS.conflict.title })).toBeVisible();
    await page.goto(`${REPO}/pulls?q=${encodeURIComponent(PULLS.merged.title)}`);
    await page.getByRole("button", { name: /Closed/ }).click();
    const merged = page.getByRole("listitem").filter({ hasText: PULLS.merged.title });
    await expect(merged.getByRole("img", { name: "Merged" })).toBeVisible();
  });

  test("Unterhaltung mit Review, Faden und Prüfung; Commits und Dateien", async ({ page }) => {
    await page.goto(`${REPO}/pulls/${PULLS.greeting.number}`);
    await expect(page.getByRole("heading", { name: PULLS.greeting.title })).toBeVisible();
    await expect(page.getByRole("link", { name: PULLS.greeting.branch })).toBeVisible();
    await expect(page.getByText("Nice idea.")).toBeVisible();
    const thread = page.getByRole("region", { name: `Comments on src/main.ts, line ${PULLS.commentLine}` });
    await expect(thread.getByText(PULLS.comment)).toBeVisible();
    await expect(page.getByText("All checks have passed")).toBeVisible();
    await expect(page.getByRole("link", { name: `Details ${PULLS.check}` })).toHaveAttribute(
      "href",
      /ci\.example\.org/,
    );
    await expect(page.getByRole("button", { name: "Merge" })).toHaveCount(0);

    await page.getByRole("link", { name: "Commits" }).last().click();
    await expect(page.getByText("Take the name from the command line")).toBeVisible();
    await expect(page.getByText("Greet the user", { exact: true })).toBeVisible();

    await page.getByRole("link", { name: /Files changed/ }).click();
    await expect(page.getByRole("region", { name: "src/main.ts" }).first()).toBeVisible();
    await expect(page.getByText(PULLS.comment)).toBeVisible();
    await expect(page.getByRole("button", { name: "Submit review" })).toHaveCount(0);
  });

  test("Konflikt und gemergter Pull Request", async ({ page }) => {
    await page.goto(`${REPO}/pulls/${PULLS.conflict.number}`);
    await expect(page.getByText("Cannot be merged right now")).toBeVisible();
    await page.goto(`${REPO}/pulls/${PULLS.merged.number}`);
    await expect(page.getByText("Merged", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("merged this pull request")).toBeVisible();
  });

  test("ein Kommentar unter einer eingefügten Zeile steht an seiner Zeile", async ({ page }) => {
    // position der API ist die Zeile im Commit, den Blame findet; über der Zeile ist seitdem eine eingefügt
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const path = `notes/shift-${stamp}.txt`;
    await writeFile(admin, {
      branch: `e2e/base-${stamp}`,
      from: "main",
      path,
      content: "a\nb\nc\nd\n",
      message: "Base",
    });
    await writeFile(admin, {
      branch: `e2e/head-${stamp}`,
      from: `e2e/base-${stamp}`,
      path,
      content: "a\ninserted\nb\nc\nd\n",
      message: "Insert a line",
    });
    const pull = await admin<{ number: number; head: { sha: string } }>(
      "POST",
      `/repos/${SEED.org}/${SEED.repo}/pulls`,
      {
        title: `Shifted ${stamp}`,
        head: `e2e/head-${stamp}`,
        base: `e2e/base-${stamp}`,
      },
    );
    await admin("POST", `/repos/${SEED.org}/${SEED.repo}/pulls/${pull.number}/reviews`, {
      event: "COMMENT",
      commit_id: pull.head.sha,
      comments: [{ path, new_position: 4, body: "About line c." }],
    });
    await page.goto(`${REPO}/pulls/${pull.number}/files`);
    await expect(page.getByRole("region", { name: `Comments on ${path}, line 4` })).toContainText("About line c.");
    await expect(page.getByText(/no longer matches/)).toHaveCount(0);
  });

  test("ein Pull Request unter /issues führt zur Seite des Pull Requests", async ({ page }) => {
    await page.goto(`${REPO}/issues/${PULLS.greeting.number}`);
    await expect(page).toHaveURL(new RegExp(`${REPO}/pulls/${PULLS.greeting.number}$`));
  });
});

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  test("Zeile kommentieren und Änderungen anfordern", async ({ page }) => {
    const title = `Review me ${Date.now()}`;
    const number = await newPull(title);
    await page.goto(`${REPO}/pulls/${number}/files`);
    await page.getByRole("button", { name: "Comment on this line" }).first().click();
    await page.getByRole("textbox", { name: "Comment on this line" }).fill("Please add a second paragraph.");
    await page.getByRole("button", { name: "Add to review" }).click();
    await expect(page.getByText("Please add a second paragraph.")).toBeVisible();

    await page.getByRole("button", { name: /Submit review/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("With 1 line comment.")).toBeVisible();
    await dialog.getByRole("radio", { name: /Request changes/ }).check();
    await dialog.getByRole("textbox", { name: "Review summary" }).fill("Almost there.");
    await dialog.getByRole("button", { name: "Submit review" }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByRole("link", { name: "Conversation" }).click();
    await expect(page.getByText("requested changes")).toBeVisible();
    await expect(page.getByText("Almost there.")).toBeVisible();
    await expect(page.getByText("Please add a second paragraph.")).toBeVisible();
  });

  test("ein gescheitertes Review lässt keine Kommentare zurück", async ({ page }) => {
    // Umbenannte Datei: die alte Seite unter dem neuen Pfad lässt Forgejo scheitern (ReverseLineBlame, 500)
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const base = `e2e/rename-base-${stamp}`;
    const oldPath = `notes/old-${stamp}.txt`;
    const newPath = `notes/new-${stamp}.txt`;
    await writeFile(admin, {
      branch: base,
      from: "main",
      path: oldPath,
      content: "one\ntwo\nthree\nfour\n",
      message: "Base",
    });
    const current = await admin<{ sha: string }>(
      "GET",
      `/repos/${SEED.org}/${SEED.repo}/contents/${oldPath}?ref=${base}`,
    );
    await admin("POST", `/repos/${SEED.org}/${SEED.repo}/contents`, {
      message: "Rename",
      branch: base,
      new_branch: `e2e/rename-head-${stamp}`,
      files: [
        {
          operation: "update",
          from_path: oldPath,
          path: newPath,
          sha: current.sha,
          content: Buffer.from("one\ntwo\nthree\nFOUR\n").toString("base64"),
        },
      ],
    });
    const pull = await admin<{ number: number; head: { sha: string } }>(
      "POST",
      `/repos/${SEED.org}/${SEED.repo}/pulls`,
      {
        title: `Retry ${stamp}`,
        head: `e2e/rename-head-${stamp}`,
        base,
      },
    );
    const number = pull.number;
    await page.goto(`${REPO}/pulls/${number}/files`);
    await page.evaluate(
      ({ key, path }) =>
        sessionStorage.setItem(
          key,
          JSON.stringify([{ id: "ok", path, side: "new", line: 1, text: "one", body: "Keep this one." }]),
        ),
      { key: `verzweigt:review:${SEED.org}/${SEED.repo}#${number}`, path: newPath },
    );
    await page.reload();
    // Der erste Versuch trägt einen zweiten Kommentar, an dem Forgejo scheitert: die alte Seite unter dem neuen Pfad.
    // Die Seite selbst schickt so etwas nicht; so entsteht der Fehler nach dem ersten angelegten Kommentar.
    const broken = `,{"t":10,"i":99,"p":{"k":["path","side","line","body"],"v":[{"t":1,"s":"${newPath}"},{"t":1,"s":"old"},{"t":0,"s":4},{"t":1,"s":"Broken line."}]},"o":0}`;
    await page.route("**/_serverFn/**", (route) => {
      const body = route.request().postData() ?? "";
      const anchor = '"Keep this one."}]},"o":0}';
      if (!body.includes(anchor)) return route.continue();
      return route.continue({ postData: body.replace(anchor, anchor + broken) });
    });
    await page.getByRole("button", { name: /Submit review/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Submit review" }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await page.unrouteAll();

    await dialog.getByRole("button", { name: "Submit review" }).click();
    await expect(dialog).toHaveCount(0);

    const reviews = await admin<{ user: { login: string }; comments_count: number }[]>(
      "GET",
      `/repos/${SEED.org}/${SEED.repo}/pulls/${number}/reviews`,
    );
    expect(reviews.filter((review) => review.user.login === "alice").map((review) => review.comments_count)).toEqual([
      1,
    ]);
  });

  test("Entwürfe überstehen einen neuen Push", async ({ page }) => {
    const { number, branch } = await newPullWithBranch(`Pushed ${Date.now()}`);
    await page.goto(`${REPO}/pulls/${number}/files`);
    await page.getByRole("button", { name: "Comment on this line" }).first().click();
    await page.getByRole("textbox", { name: "Comment on this line" }).fill("Still here after the push.");
    await page.getByRole("button", { name: "Add to review" }).click();
    await writeFile(admin, { branch, path: `notes/extra-${Date.now()}.md`, content: "More\n", message: "Push more" });
    await page.reload();
    await expect(page.getByText("Still here after the push.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Submit review/ })).toContainText("1");
  });

  test("ein Entwurf geht nach einem Push nicht an eine andere Zeile", async ({ page }) => {
    // Entwurf an „Second line.“ (neue Zeile 4); danach fügt ein Push darüber eine Zeile ein
    const { number, branch } = await newPullWithBranch(`Shift draft ${Date.now()}`);
    const files = await admin<{ filename: string }[]>("GET", `/repos/${SEED.org}/${SEED.repo}/pulls/${number}/files`);
    const path = files[0]?.filename ?? "";
    await page.goto(`${REPO}/pulls/${number}/files`);
    await page.getByRole("button", { name: "Comment on this line" }).nth(3).click();
    await page.getByRole("textbox", { name: "Comment on this line" }).fill("About the second line.");
    await page.getByRole("button", { name: "Add to review" }).click();
    await expect(page.getByText("About the second line.")).toBeVisible();

    await writeFile(admin, {
      branch,
      path,
      content: "# Notes\n\nInserted above.\nFirst line.\nSecond line.\n",
      message: "Insert a line above",
    });
    // Forgejo aktualisiert den Pull Request nach dem Push im Hintergrund; erst dann zeigt der Diff den neuen Stand
    await expect(async () => {
      const diff = await admin<{ additions: number }>("GET", `/repos/${SEED.org}/${SEED.repo}/pulls/${number}`);
      expect(diff.additions).toBe(5);
    }).toPass();
    await expect(async () => {
      await page.reload();
      await expect(page.getByText("Inserted above.")).toBeVisible({ timeout: 1000 });
    }).toPass();
    await expect(page.getByText("About the second line.")).toBeVisible();
    // Geprüft wird, was Verzweigt abschickt: Forgejo setzt kurz nach einem Push die Zeile selbst noch nach dem alten
    // Stand (refs/pull/N/head wird im Hintergrund nachgezogen), das liegt nicht an der Oberfläche
    const sent = page.waitForRequest(
      (request) => request.method() === "POST" && (request.postData() ?? "").includes("About the second line."),
    );
    await page.getByRole("button", { name: /Submit review/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Review summary" }).fill("See the line comment.");
    await dialog.getByRole("button", { name: "Submit review" }).click();
    await expect(dialog).toHaveCount(0);
    const body = (await sent).postData() ?? "";
    // Die Zeile steht im Aufruf als {"t":0,"s":<Zeile>} hinter "new"
    expect(body).toContain('{"t":1,"s":"new"},{"t":0,"s":5}');
  });

  test("ein Klick stimmt zu; danach steht die Zustimmung statt des Knopfs da", async ({ page }) => {
    const number = await newPull(`Approve me ${Date.now()}`);
    await page.goto(`${REPO}/pulls/${number}`);
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.getByText("approved these changes")).toBeVisible();
    await expect(page.getByText("You approved")).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
    const reviews = await admin<{ state: string; body: string; user: { login: string } }[]>(
      "GET",
      `/repos/${SEED.org}/${SEED.repo}/pulls/${number}/reviews`,
    );
    expect(reviews.map(({ state, body, user }) => [state, body, user.login])).toEqual([["APPROVED", "", SEED.user]]);
  });

  test("mit Entwürfen öffnet Zustimmen den Review-Dialog, statt abzuschicken", async ({ page }) => {
    const number = await newPull(`Approve with drafts ${Date.now()}`);
    await page.goto(`${REPO}/pulls/${number}/files`);
    await page.getByRole("button", { name: "Comment on this line" }).first().click();
    await page.getByRole("textbox", { name: "Comment on this line" }).fill("One small thing.");
    await page.getByRole("button", { name: "Add to review" }).click();
    await page.getByRole("link", { name: "Conversation" }).click();

    await page.getByRole("button", { name: "Approve", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("With 1 line comment.")).toBeVisible();
    await expect(dialog.getByRole("radio", { name: /Approve/ })).toBeChecked();
    await expect(page).toHaveURL(new RegExp(`/pulls/${number}/files$`));
    expect(await admin("GET", `/repos/${SEED.org}/${SEED.repo}/pulls/${number}/reviews`)).toEqual([]);

    await dialog.getByRole("button", { name: "Submit review" }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole("link", { name: "Conversation" }).click();
    await expect(page.getByText("approved these changes")).toBeVisible();
    await expect(page.getByText("One small thing.")).toBeVisible();
  });

  test("Zustimmen mit Entwürfen in der geteilten Ansicht behält die Ansicht", async ({ page }) => {
    const number = await newPull(`Approve in split view ${Date.now()}`);
    await page.goto(`${REPO}/pulls/${number}/files?view=split`);
    await page.getByRole("button", { name: "Comment on this line" }).first().click();
    await page.getByRole("textbox", { name: "Comment on this line" }).fill("Split view note.");
    await page.getByRole("button", { name: "Add to review" }).click();

    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("radio", { name: /Approve/ })).toBeChecked();
    await expect(page).toHaveURL(new RegExp(`/pulls/${number}/files\\?view=split$`));
  });

  test("eigener Pull Request: nur kommentieren, nicht zustimmen", async ({ page }) => {
    await page.goto(`${REPO}/pulls/${PULLS.greeting.number}/files`);
    await expect(page.getByRole("heading", { name: PULLS.greeting.title })).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: /Submit review/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("radio", { name: /Comment/ })).toBeVisible();
    await expect(dialog.getByRole("radio", { name: /Approve/ })).toHaveCount(0);
  });

  test("Squash und mergen", async ({ page }) => {
    const title = `Merge me ${Date.now()}`;
    const number = await newPull(title);
    await page.goto(`${REPO}/pulls/${number}`);
    // Fällt der Aufruf in die zweite Prüfung, steht erst „Cannot be merged right now“; die Seite lädt alle 5 s nach
    await expect(page.getByText("This branch has no conflicts with the target")).toBeVisible({ timeout: 15_000 });
    await page.getByLabel("Merge style").selectOption("squash");
    await page.getByRole("button", { name: "Merge", exact: true }).click();
    await page.getByRole("button", { name: "Confirm merge" }).click();
    await expect(page.getByText("Merged", { exact: true }).first()).toBeVisible();
    const merged = await admin<{ merged: boolean }>("GET", `/repos/${SEED.org}/${SEED.repo}/pulls/${number}`);
    expect(merged.merged).toBe(true);
  });

  test("geschützter Head-Branch: gemergt, der Branch bleibt; danach gelöscht ohne Link", async ({ page }) => {
    const { number, branch } = await newPullWithBranch(`Protected ${Date.now()}`);
    const repoApi = `/repos/${SEED.org}/${SEED.repo}`;
    await admin("POST", `${repoApi}/branch_protections`, { rule_name: branch });
    await page.goto(`${REPO}/pulls/${number}`);
    await page.getByRole("checkbox", { name: /Delete the branch/ }).check();
    await page.getByRole("button", { name: "Merge", exact: true }).click();
    await page.getByRole("button", { name: "Confirm merge" }).click();
    await expect(page.getByText("Merged", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);

    // Gelöschter Branch: Forgejo meldet refs/pull/N/head, Verzweigt zeigt den Namen ohne Link
    await admin("DELETE", `${repoApi}/branch_protections/${encodeURIComponent(branch)}`);
    await admin("DELETE", `${repoApi}/branches/${encodeURIComponent(branch)}`);
    await page.reload();
    await expect(page.getByText(branch, { exact: true }).first()).toBeVisible();
    await expect(page.locator('a[href*="refs/pull"]')).toHaveCount(0);
    await expect(page.getByRole("link", { name: branch, exact: true })).toHaveCount(0);
  });
});

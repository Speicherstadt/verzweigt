import { expect, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { ACTIONS } from "./seed-actions.ts";
import { writeFile } from "./seed-pulls.ts";

/**
 * Auto-Merge und „Branch aktualisieren“ gegen das echte Forgejo. Der Auto-Merge wartet auf die Prüfung von gated.yml
 * im Repo der Workflows (e2e/seed-actions.ts), die erst mit dem Label `go` grün wird; gemergt wird in eigene
 * Ziel-Branches, damit kein anderer Test einen veränderten main sieht.
 */

const admin = api();
const stamp = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

type Status = { statuses: { context: string; status: string }[] | null };

/**
 * Pull Request in acme/pipelines gegen einen eigenen Ziel-Branch, dessen Schutz die Prüfung von gated.yml verlangt.
 * Wartet, bis Forgejo diese Prüfung als laufend meldet: Erst dann bietet die Seite den Auto-Merge an.
 */
async function gatedPull(title: string): Promise<{ number: number; labelId: number }> {
  const id = stamp();
  const repo = `/repos/${SEED.org}/${ACTIONS.repo}`;
  const base = `automerge/target-${id}`;
  await admin("POST", `${repo}/branches`, { new_branch_name: base, old_ref_name: "main" });
  await admin("POST", `${repo}/branch_protections`, {
    rule_name: base,
    enable_status_check: true,
    status_check_contexts: [ACTIONS.gatedContexts],
  });
  const head = await writeFile(admin, {
    repo,
    branch: `automerge/${id}`,
    from: "main",
    path: `notes/${id}.md`,
    content: "Merged by Forgejo once the gate is green.\n",
    message: `Add notes ${id}`,
  });
  const pull = await admin<{ number: number }>("POST", `${repo}/pulls`, { title, head: `automerge/${id}`, base });
  await expect(async () => {
    const { statuses } = await admin<Status>("GET", `${repo}/commits/${head}/status`);
    expect(statuses?.find((item) => item.context.startsWith("gated /"))?.status).toBe("pending");
  }).toPass({ timeout: 60_000 });
  const labels = await admin<{ id: number; name: string }[]>("GET", `${repo}/labels?limit=50`);
  const label = labels.find((item) => item.name === ACTIONS.gateLabel);
  if (!label) throw new Error(`Label ${ACTIONS.gateLabel} fehlt`);
  return { number: pull.number, labelId: label.id };
}

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  test("Auto-Merge planen, abbrechen, erneut planen; nach grüner Prüfung gemergt", async ({ page }) => {
    test.setTimeout(180_000);
    const repo = `/repos/${SEED.org}/${ACTIONS.repo}`;
    const { number, labelId } = await gatedPull(`Auto-merge ${Date.now()}`);
    try {
      await page.goto(`/${SEED.org}/${ACTIONS.repo}/pulls/${number}`);
      await expect(page.getByText("Checks are running")).toBeVisible();
      // Merge sofort verbietet der Branch-Schutz; angeboten wird der Auto-Merge
      await page.getByRole("button", { name: "Merge when checks succeed" }).click();
      const scheduled = page.getByText("Auto-merge scheduled by alice");
      await expect(scheduled).toBeVisible();
      await expect(page.getByText("scheduled this pull request to merge when checks succeed")).toBeVisible();
      await expect(page.getByRole("button", { name: "Merge when checks succeed" })).toHaveCount(0);

      await page.getByRole("button", { name: "Cancel auto-merge" }).click();
      await expect(scheduled).toHaveCount(0);
      await expect(page.getByText("cancelled the auto-merge")).toBeVisible();

      await page.getByRole("button", { name: "Merge when checks succeed" }).click();
      await expect(scheduled).toBeVisible();
      const open = await admin<{ merged: boolean }>("GET", `${repo}/pulls/${number}`);
      expect(open.merged).toBe(false);

      // Die Prüfung wird grün, Forgejo merged von selbst; die Seite lädt nach, solange der Auto-Merge wartet
      await admin("POST", `${repo}/issues/${number}/labels`, { labels: [labelId] });
      await expect(page.getByText("Merged", { exact: true }).first()).toBeVisible({ timeout: 90_000 });
      const merged = await admin<{ merged: boolean; merged_by: { login: string } }>("GET", `${repo}/pulls/${number}`);
      expect(merged.merged).toBe(true);
      expect(merged.merged_by.login).toBe(SEED.user);
    } finally {
      // Gibt den Runner frei, auch wenn der Test vorher scheitert
      await admin("POST", `${repo}/issues/${number}/labels`, { labels: [labelId] });
    }
  });

  test("Branch aktualisieren bringt einen veralteten Pull Request auf den Stand des Ziels", async ({ page }) => {
    const id = stamp();
    const repo = `/repos/${SEED.org}/${SEED.repo}`;
    const base = `e2e/target-${id}`;
    const branch = `e2e/behind-${id}`;
    await admin("POST", `${repo}/branches`, { new_branch_name: base, old_ref_name: "main" });
    await writeFile(admin, {
      branch,
      from: "main",
      path: `notes/${id}.md`,
      content: "From the pull request.\n",
      message: `Add notes ${id}`,
    });
    const pull = await admin<{ number: number }>("POST", `${repo}/pulls`, {
      title: `Behind ${id}`,
      head: branch,
      base,
    });
    // Danach kommt ein Commit in den Ziel-Branch, den der Pull Request nicht hat
    await writeFile(admin, {
      branch: base,
      path: `notes/base-${id}.md`,
      content: "From the target branch.\n",
      message: `Move the target ${id}`,
    });

    try {
      await page.goto(`/${SEED.org}/${SEED.repo}/pulls/${pull.number}`);
      await expect(page.getByText(`This branch is behind ${base}`)).toBeVisible();
      await expect(page.getByLabel("Update method")).toHaveValue("merge");
      await page.getByRole("button", { name: "Update branch" }).click();
      await expect(page.getByRole("button", { name: "Update branch" })).toHaveCount(0);

      // Der Commit des Ziels steht jetzt im Branch; der Hinweis verschwindet, sobald Forgejo neu geprüft hat
      await admin("GET", `${repo}/contents/notes/base-${id}.md?ref=${encodeURIComponent(branch)}`);
      await expect(async () => {
        await page.reload();
        await expect(page.getByText("This branch has no conflicts with the target")).toBeVisible({ timeout: 1_000 });
        await expect(page.getByText(`This branch is behind ${base}`)).toHaveCount(0);
      }).toPass({ timeout: 30_000 });
    } finally {
      // Die Ref-Auswahl lädt höchstens 100 Branches (e2e/browse.spec.ts): keine Branches liegen lassen
      await admin("PATCH", `${repo}/pulls/${pull.number}`, { state: "closed" });
      for (const name of [branch, base]) await admin("DELETE", `${repo}/branches/${encodeURIComponent(name)}`);
    }
  });
});

import { expect, type Page, test } from "@playwright/test";
import { api } from "./api.ts";
import { ALICE_STATE } from "./auth.ts";
import { SEED } from "./seed.ts";
import { ACTIONS, dispatch } from "./seed-actions.ts";

/**
 * Forgejo Actions gegen das echte Forgejo mit dem Runner der Tests (e2e/runner.ts): Liste, Lauf mit Jobs und Log,
 * neu starten und abbrechen, von Hand starten, Artefakte laden und löschen. Lauf #1 (hello.yml, beim Seeden) bleibt
 * unverändert; wer schreibt, startet eigene Läufe.
 */

const REPO = `/${SEED.org}/${ACTIONS.repo}`;
const RUNS = `/repos/${SEED.org}/${ACTIONS.repo}/actions/runs`;
const admin = api();

type Run = { id: number; status: string };

/** Überschrift des Laufs mit Zustand, Titel und Nummer; die Seitenleiste hat eine eigene zweite Ebene */
const title = (page: Page) => page.getByRole("main").getByRole("heading", { level: 2 });

async function runByNumber(number: number): Promise<Run> {
  const { workflow_runs } = await admin<{ workflow_runs: Run[] }>("GET", `${RUNS}?run_number=${number}`);
  const run = workflow_runs[0];
  if (!run) throw new Error(`Lauf #${number} fehlt`);
  return run;
}

/** Wartet, bis Forgejo den Lauf als fertig meldet; der Runner braucht dafür wenige Sekunden */
async function waitForStatus(number: number, status: string) {
  await expect(async () => expect((await runByNumber(number)).status).toBe(status)).toPass({ timeout: 60_000 });
}

/** Läufe, die auf einen Runner warten, den es nicht gibt, bleiben sonst für immer stehen */
async function cancel(number: number) {
  const run = await runByNumber(number);
  await admin("POST", `${RUNS}/${run.id}/cancel`);
}

test.describe("ohne Anmeldung", () => {
  test("Liste der Läufe mit Filtern nach Workflow und Zustand", async ({ page }) => {
    const waiting = await dispatch(admin, ACTIONS.waiting);
    try {
      await page.goto(REPO);
      await page.getByRole("link", { name: "Actions" }).click();
      await expect(page).toHaveURL(new RegExp(`${REPO}/actions$`));
      const runs = page.getByRole("list", { name: "Workflow runs" });
      await expect(runs.getByRole("listitem").first()).toBeVisible();

      await page.getByLabel("Workflow", { exact: true }).selectOption(ACTIONS.waiting);
      await expect(page).toHaveURL(/workflow=waiting\.yml/);
      // Erst wenn die Liste gefiltert ist: Vorher steht dort auch „#N“ als Ref eines Laufs zu Pull Request N
      await expect(runs.getByRole("listitem").filter({ hasNotText: ACTIONS.waiting })).toHaveCount(0);
      const row = runs.getByRole("listitem").filter({ hasText: new RegExp(`#${waiting}(?!\\d)`) });
      await expect(row).toContainText(ACTIONS.waiting);
      await expect(row).toContainText("workflow_dispatch");
      await expect(row.getByText("Waiting", { exact: true })).toBeAttached();
      await expect(runs.getByRole("listitem").filter({ hasText: ACTIONS.hello })).toHaveCount(0);

      await page.getByLabel("Status").selectOption("success");
      await expect(page).toHaveURL(/status=success/);
      await expect(page.getByText("No runs match these filters.")).toBeVisible();
      await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
        "href",
        /\/acme\/pipelines\/actions\?workflow=waiting\.yml&status=1$/,
      );

      // Lauf #1 steht auf der letzten Seite; die Gesamtzahl kommt aus der API, weil andere Tests Läufe anlegen. Nach
      // Titel und Nummer: Der Auto-Merge (e2e/auto-merge.spec.ts) merged Pull Request #1 und startet hello.yml mit
      // „… (#1)“ im Titel, neue Branches starten hello.yml mit dem Titel von Lauf #1
      const { total_count } = await admin<{ total_count: number }>("GET", `${RUNS}?limit=1`);
      await page.goto(`${REPO}/actions?page=${Math.ceil(total_count / 20)}`);
      const first = runs
        .getByRole("listitem")
        .filter({ has: page.getByRole("link", { name: ACTIONS.firstRunTitle, exact: true }) })
        .filter({ hasText: /#1(?!\d)/ });
      await expect(first).toContainText(ACTIONS.hello);
      await expect(first).toContainText("push");
      await expect(first).toContainText("main");
    } finally {
      await cancel(waiting);
    }
  });

  test("Lauf mit Jobs, Schritten und Log als reiner Text", async ({ page }) => {
    await waitForStatus(1, "success");
    await page.goto(`${REPO}/actions/runs/1`);
    await expect(title(page)).toHaveText(new RegExp(`Success\\s*${ACTIONS.firstRunTitle}\\s*#1`));
    const jobs = page.getByRole("navigation", { name: "Jobs" });
    await expect(jobs.getByRole("link", { name: new RegExp(ACTIONS.job) })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("list", { name: "Steps" })).toContainText(ACTIONS.step);

    const log = page.getByRole("region", { name: `Log of ${ACTIONS.job}` });
    await expect(log).toContainText(ACTIONS.line);
    // ANSI-Grün wird zum Token, HTML aus dem Log bleibt Text
    await expect(log.locator(".text-added-foreground", { hasText: ACTIONS.green })).toBeVisible();
    await expect(log.getByText(ACTIONS.html, { exact: false })).toBeVisible();
    await expect(log.locator("b")).toHaveCount(0);
    await expect(log).not.toContainText("\u001b");
    await expect(log).not.toContainText("2026-");

    await jobs.getByRole("link", { name: new RegExp(ACTIONS.followUp) }).click();
    await expect(page).toHaveURL(/job=1/);
    await expect(page.getByRole("region", { name: `Log of ${ACTIONS.followUp}` })).toContainText("done");
    await expect(page.getByText(`Needs ${ACTIONS.job}`)).toBeVisible();
    await expect(page.getByRole("link", { name: "Open in Forgejo" })).toHaveAttribute(
      "href",
      /\/acme\/pipelines\/actions\/runs\/1\/jobs\/1$/,
    );
    // Ohne Anmeldung kein Neu starten
    await expect(page.getByRole("button", { name: /Re-run/ })).toHaveCount(0);
  });

  test("Einen Lauf, den es nicht gibt, gibt es nicht", async ({ page }) => {
    const response = await page.goto(`${REPO}/actions/runs/999999`);
    expect(response?.status()).toBe(404);
  });

  test("Ohne Anmeldung kein Workflow starten", async ({ page }) => {
    await page.goto(`${REPO}/actions`);
    await expect(page.getByRole("list", { name: "Workflow runs" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Run workflow" })).toHaveCount(0);
    await page.goto(`${REPO}/actions/dispatch`);
    await expect(page.getByText("You can't run workflows here")).toBeVisible();
    await expect(page.getByRole("button", { name: "Run workflow" })).toHaveCount(0);
  });

  test("Der Download prüft ID und Zugriff über Forgejo", async ({ request }) => {
    // Keine ID, kein Pfad; ein privates Repo sieht ohne Anmeldung niemand, auch nicht seine Artefakte
    expect((await request.get(`${REPO}/actions/artifacts/abc`)).status()).toBe(404);
    expect((await request.get(`${REPO}/actions/artifacts/999999999`)).status()).toBe(404);
    expect((await request.get(`/${SEED.org}/secret/actions/artifacts/1`)).status()).toBe(404);
  });
});

test.describe("als alice", () => {
  test.use({ storageState: ALICE_STATE });

  test("Lauf und einzelnen Job neu starten", async ({ page }) => {
    const number = await dispatch(admin, ACTIONS.hello);
    await waitForStatus(number, "success");
    await page.goto(`${REPO}/actions/runs/${number}`);
    await expect(title(page)).toContainText("Success");

    await page.getByRole("button", { name: "Re-run all jobs" }).click();
    // Die Seite lädt nach, solange der Lauf nicht fertig ist; danach steht der zweite Versuch da
    await expect(page.getByText("Attempt 2")).toBeVisible({ timeout: 60_000 });
    await expect(title(page)).toContainText("Success", { timeout: 60_000 });
    await expect(page.getByRole("region", { name: `Log of ${ACTIONS.job}` })).toContainText(ACTIONS.line);

    await page.getByRole("button", { name: "Re-run job" }).click();
    await expect(page.getByText("Attempt 3")).toBeVisible({ timeout: 60_000 });
    await expect(title(page)).toContainText("Success", { timeout: 60_000 });
  });

  test("Workflow von Hand starten, mit Branch und Eingaben", async ({ page }) => {
    await page.goto(`${REPO}/actions`);
    await page.getByRole("link", { name: "Run workflow" }).click();
    await expect(page).toHaveURL(new RegExp(`${REPO}/actions/dispatch`));
    // Erst die neue Seite: Die Liste hat auch ein Feld „Workflow“
    await expect(page.getByRole("heading", { name: "Run workflow" })).toBeVisible();
    await page.getByLabel("Workflow", { exact: true }).selectOption(ACTIONS.dispatch);
    await expect(page.getByRole("button", { name: "Branch: main" })).toBeVisible();
    await expect(page.getByLabel("Greeting")).toHaveValue("Hello");
    await expect(page.getByLabel("Level")).toHaveValue("low");
    await expect(page.getByLabel("Times")).toHaveValue("2");
    await page.getByLabel("Greeting").fill("Moin");
    await page.getByLabel("Shout").check();
    await page.getByLabel("Level").selectOption("high");
    await page.getByLabel("Times").fill("3");
    await page.getByRole("button", { name: "Run workflow" }).click();

    // Forgejo gibt die Nummer des neuen Laufs zurück (return_run_info); die Seite führt dorthin
    await expect(page).toHaveURL(new RegExp(`${REPO}/actions/runs/\\d+$`));
    await expect(title(page)).toContainText("Success", { timeout: 60_000 });
    await expect(page.getByRole("region", { name: "Log of echo" })).toContainText(
      `${ACTIONS.dispatchLine} Moin loud=true level=high times=3`,
    );
  });

  test("Artefakte laden, abgelaufene erkennen, löschen", async ({ page }) => {
    const number = await dispatch(admin, ACTIONS.artifact);
    await waitForStatus(number, "success");
    // `stale` ist sofort fällig; abgelaufen heißt es erst, wenn die Cron-Aufgabe gelaufen ist
    await admin("POST", "/admin/cron/cleanup_actions");
    const { id } = await runByNumber(number);
    await expect(async () => {
      const artifacts = await admin<{ name: string; expired: boolean }[]>("GET", `${RUNS}/${id}/artifacts`);
      expect(artifacts.find((artifact) => artifact.name === ACTIONS.stale)?.expired).toBe(true);
    }).toPass({ timeout: 30_000 });

    await page.goto(`${REPO}/actions/runs/${number}`);
    const artifacts = page.getByRole("region", { name: "Artifacts" });
    const report = artifacts.getByRole("link", { name: ACTIONS.report });
    await expect(report).toHaveAttribute("href", new RegExp(`^${REPO}/actions/artifacts/\\d+$`));
    await expect(artifacts).toContainText(`${ACTIONS.reportText.length} B`);
    await expect(artifacts.getByRole("link", { name: ACTIONS.stale })).toHaveCount(0);
    await expect(artifacts.getByRole("listitem").filter({ hasText: ACTIONS.stale })).toContainText("Expired");

    // Über Verzweigt, als Anhang; Forgejo packt die Datei in ein ZIP
    const download = page.waitForEvent("download");
    await report.click();
    expect((await download).suggestedFilename()).toBe(`${ACTIONS.report}.zip`);
    const response = await page.request.get((await report.getAttribute("href")) ?? "");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("application/zip");
    expect(response.headers()["content-disposition"]).toContain(`attachment; filename="${ACTIONS.report}.zip"`);
    expect((await response.body()).subarray(0, 2).toString()).toBe("PK");

    await artifacts.getByRole("button", { name: `Delete artifact ${ACTIONS.report}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete artifact" }).click();
    await expect(artifacts.getByRole("link", { name: ACTIONS.report })).toHaveCount(0);
    await expect(artifacts).toContainText(ACTIONS.stale);
  });

  test("Wartenden Lauf abbrechen", async ({ page }) => {
    const number = await dispatch(admin, ACTIONS.waiting);
    try {
      await page.goto(`${REPO}/actions/runs/${number}`);
      await expect(title(page)).toContainText("Waiting");
      await expect(page.getByText("No runner has picked up this job yet.")).toBeVisible();
      await expect(page.getByText("There is no log for this job yet.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Re-run all jobs" })).toHaveCount(0);

      await page.getByRole("button", { name: "Cancel run" }).click();
      await expect(title(page)).toContainText("Cancelled");
      await expect(page.getByRole("button", { name: "Re-run all jobs" })).toBeVisible();
    } finally {
      await cancel(number);
    }
  });
});

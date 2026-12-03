import type { ActionArtifact, ActionJob, ActionRun, DispatchWorkflow, JobLog } from "../lib/action-types.ts";
import { encodePath } from "../lib/paths.ts";
import { parseDispatchWorkflow, toArtifact } from "./action-dispatch.ts";
import { LOG_TAIL_BYTES, parseLog } from "./action-log.ts";
import { type ActionFailure, actionFailure, toJob, toRun, workflowFiles } from "./actions.ts";
import { call, fetchRaw, forgejo } from "./forgejo/client.ts";
import type { Result } from "./forgejo/errors.ts";

/** Aufrufe an Forgejo für die Seiten zu Actions; die Server-Funktionen in src/server/fns/actions*.ts nutzen sie */

type RepoPath = { owner: string; repo: string };

/** Die Ordner, in denen Forgejo Workflows sucht, in seiner Reihenfolge; es nimmt den ersten, den es gibt */
const WORKFLOW_DIRS = [".forgejo/workflows", ".gitea/workflows", ".github/workflows"] as const;

/** Ordner und Workflow-Dateien auf dem Standard-Branch (ListWorkflows in modules/actions/workflows.go) */
async function loadWorkflowDir(path: RepoPath): Promise<{ dir: string; files: string[] }> {
  for (const filepath of WORKFLOW_DIRS) {
    const result = await call(() =>
      forgejo().GET("/repos/{owner}/{repo}/contents/{filepath}", { params: { path: { ...path, filepath } } }),
    );
    if (result.ok && Array.isArray(result.data)) return { dir: filepath, files: workflowFiles(result.data) };
  }
  return { dir: "", files: [] };
}

export const loadWorkflows = async (path: RepoPath): Promise<string[]> => (await loadWorkflowDir(path)).files;

/** Höchstens so viele Workflow-Dateien liest die Seite „Workflow starten“ */
const DISPATCH_FILE_LIMIT = 50;

/**
 * Workflows mit `workflow_dispatch` auf dem Standard-Branch, mit ihren Eingaben. Wie das UI von Forgejo liest
 * Verzweigt dazu die Dateien des Standard-Branches (routers/web/repo/actions/actions.go); gestartet wird dann die
 * Datei des gewählten Branches.
 */
export async function loadDispatchWorkflows(path: RepoPath): Promise<DispatchWorkflow[]> {
  const { dir, files } = await loadWorkflowDir(path);
  const base = `/repos/${encodeURIComponent(path.owner)}/${encodeURIComponent(path.repo)}/raw/`;
  const workflows = await Promise.all(
    files.slice(0, DISPATCH_FILE_LIMIT).map(async (file) => {
      const result = await fetchRaw(base + encodePath(`${dir}/${file}`));
      return result.ok ? parseDispatchWorkflow(file, await result.data.text()) : null;
    }),
  );
  return workflows.filter((workflow) => workflow !== null);
}

/** Höchstens so viele Artefakte zeigt ein Lauf; Forgejo gibt je Seite höchstens 50 (MaxResponseItems) */
export const ARTIFACT_LIMIT = 50;

/** Artefakte eines Laufs, hochgeladene und abgelaufene (ListActionRunArtifacts in routers/api/v1/repo/action.go) */
export async function loadArtifacts(path: RepoPath, runId: number): Promise<Result<ActionArtifact[]>> {
  const result = await call(() =>
    forgejo().GET("/repos/{owner}/{repo}/actions/runs/{run_id}/artifacts", {
      params: { path: { ...path, run_id: runId }, query: { limit: ARTIFACT_LIMIT } },
    }),
  );
  return result.ok ? { ok: true, data: result.data.map(toArtifact) } : result;
}

/**
 * Ein Lauf nach seiner Nummer im Repo. Forgejo nutzt die Nummer in seinen URLs (/actions/runs/{index},
 * routers/web/repo/actions/view.go), die API die ID; `run_number` filtert nach der Nummer (FindRunOptions in
 * models/actions/run_list.go). Mit dem Repo, dessen `permissions` für die angemeldete Person gelten.
 */
export async function findRun(
  path: RepoPath,
  number: number,
): Promise<Result<{ run: ActionRun; canWrite: boolean } | null>> {
  const result = await call(() =>
    forgejo().GET("/repos/{owner}/{repo}/actions/runs", {
      params: { path, query: { run_number: number, limit: 1 } },
    }),
  );
  if (!result.ok) return result;
  const found = result.data.workflow_runs?.[0];
  if (!found) return { ok: true, data: null };
  return { ok: true, data: { run: toRun(found), canWrite: found.repository?.permissions?.push ?? false } };
}

/** Höchstens so viele Jobs holen ihre Schritte einzeln; ein Workflow mit mehr Jobs zeigt den Rest ohne Schritte */
const JOB_DETAIL_LIMIT = 50;

/** Jobs eines Laufs mit ihren Schritten; die Liste der API enthält keine Schritte, GET /actions/jobs/{id} schon */
export async function loadJobs(path: RepoPath, runId: number): Promise<Result<ActionJob[]>> {
  const list = await call(() =>
    forgejo().GET("/repos/{owner}/{repo}/actions/runs/{run_id}/jobs", {
      params: { path: { ...path, run_id: runId } },
    }),
  );
  if (!list.ok) return list;
  const jobs = await Promise.all(
    list.data.map(async (job, index) => {
      if (index >= JOB_DETAIL_LIMIT || !job.id) return toJob(job);
      const detail = await call(() =>
        forgejo().GET("/repos/{owner}/{repo}/actions/jobs/{job_id}", {
          params: { path: { ...path, job_id: job.id ?? 0 } },
        }),
      );
      return toJob(detail.ok ? detail.data : job);
    }),
  );
  return { ok: true, data: jobs };
}

/** „bytes 100-199/200“ → Beginn 100 */
export function rangeStart(contentRange: string | null): number {
  const match = /^bytes (\d+)-\d+\/\d+$/.exec(contentRange ?? "");
  return match ? Number(match[1]) : 0;
}

/**
 * Das Ende des Logs eines Jobs als Zeilen (GetActionJobLogs in routers/api/v1/repo/action.go: Text, Range wird
 * unterstützt). Ohne Log (noch nicht gelaufen, abgelaufen) 404, dann `none`. Ein leeres Log beantwortet Forgejo
 * auf einen Range mit 416 (http.ServeContent); dann ein zweiter Versuch ohne Range.
 */
export async function loadJobLog(path: RepoPath, jobId: number): Promise<Result<JobLog>> {
  const url = `/repos/${encodeURIComponent(path.owner)}/${encodeURIComponent(path.repo)}/actions/jobs/${jobId}/logs`;
  let result = await fetchRaw(url, { headers: { Range: `bytes=-${LOG_TAIL_BYTES}` } }, [416]);
  // Nur nach 416; nach 5xx oder Zeitüberschreitung nicht noch einmal warten und nicht das ganze Log laden
  if (result.ok && result.data.status === 416) result = await fetchRaw(url);
  if (!result.ok) return result.error === "not_found" ? { ok: true, data: { state: "none" } } : result;
  const partial = result.data.status === 206 && rangeStart(result.data.headers.get("content-range")) > 0;
  const { lines, truncated } = parseLog(await result.data.text(), partial);
  return { ok: true, data: { state: "ok", lines, truncated } };
}

export type ActionResult = { ok: true } | { ok: false; reason: ActionFailure };

/** Schreibender Aufruf ohne Antworttext (204); abgelehnte als Grund, nicht als Fehler */
export async function postAction(request: () => Promise<{ response: Response }>): Promise<ActionResult> {
  try {
    const { response } = await request();
    if (response.ok) return { ok: true };
    if (response.status >= 500) console.error(`Forgejo ${response.status} ${response.url}`);
    return { ok: false, reason: actionFailure(response.status) };
  } catch (error) {
    console.error("Forgejo unreachable:", error instanceof Error ? error.message : error);
    return { ok: false, reason: "unknown" };
  }
}

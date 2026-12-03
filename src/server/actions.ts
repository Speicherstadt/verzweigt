import {
  type ActionJob,
  type ActionRun,
  type ActionStep,
  isDone,
  RUN_STATUSES,
  type RunStatus,
} from "../lib/action-types.ts";
import type { components } from "./forgejo/schema.gen.ts";
import { toPerson } from "./issues.ts";

/** Übersetzt Läufe, Jobs und Schritte von Forgejo Actions in die Typen der Oberfläche */

type S = components["schemas"];

export const toStatus = (status: string | undefined): RunStatus =>
  RUN_STATUSES.includes(status as RunStatus) ? (status as RunStatus) : "unknown";

/** Fehlende Zeitpunkte gibt Forgejo als Nullzeit von Go aus („0001-01-01T00:00:00Z“) oder lässt sie weg */
export const toTime = (value: string | undefined): string => (value && !value.startsWith("0001-") ? value : "");

/** `duration` ist ein time.Duration von Go, in Nanosekunden (ActionRun.Duration in models/actions/run.go) */
export function toRun(run: S["ActionRun"]): ActionRun {
  return {
    id: run.id ?? 0,
    number: run.index_in_repo ?? 0,
    title: run.title ?? "",
    workflow: run.workflow_id ?? "",
    // Bei workflow_dispatch ist `event` leer, das Ereignis steht dann nur in `trigger_event`
    event: run.event || run.trigger_event || "",
    ref: run.prettyref ?? "",
    refDeleted: run.is_ref_deleted ?? false,
    sha: run.commit_sha ?? "",
    actor: run.trigger_user?.login ? toPerson(run.trigger_user) : null,
    status: toStatus(run.status),
    createdAt: toTime(run.created),
    startedAt: toTime(run.started),
    stoppedAt: toTime(run.stopped),
    durationMs: Math.max(0, Math.round((run.duration ?? 0) / 1_000_000)),
  };
}

export const toStep = (step: S["ActionRunJobStep"]): ActionStep => ({
  number: step.number ?? 0,
  name: step.name ?? "",
  status: toStatus(step.status),
  startedAt: toTime(step.started),
  stoppedAt: toTime(step.stopped),
});

/**
 * Ein Job. Die API nennt für Jobs keine Zeiten; Beginn und Ende kommen aus den Schritten, die nur
 * GET /actions/jobs/{id} liefert (ToActionRunJob in services/convert/action.go).
 */
export function toJob(job: S["ActionRunJob"]): ActionJob {
  const steps = (job.steps ?? []).map(toStep);
  const started = steps.map((step) => step.startedAt).filter(Boolean);
  const stopped = steps.map((step) => step.stoppedAt).filter(Boolean);
  const status = toStatus(job.status);
  return {
    id: job.id ?? 0,
    name: job.name ?? "",
    status,
    attempt: job.attempt ?? 0,
    needs: job.needs ?? [],
    runsOn: job.runs_on ?? [],
    steps,
    startedAt: started.sort()[0] ?? "",
    // Läuft der Job noch, hat er kein Ende, auch wenn einzelne Schritte fertig sind
    stoppedAt: isDone(status) ? (stopped.sort().at(-1) ?? "") : "",
  };
}

/** Warum Neu starten oder Abbrechen nicht ging; die Oberfläche zeigt dazu einen eigenen Text */
export type ActionFailure = "not_done" | "forbidden" | "not_found" | "unknown";

/**
 * Ordnet die Antwort von Forgejo zu (RerunActionRun, RerunActionJob, CancelActionRun in
 * routers/api/v1/repo/action.go): 400, wenn der Lauf noch läuft, der Workflow ungültig oder abgeschaltet ist.
 */
export function actionFailure(status: number): ActionFailure {
  if (status === 400) return "not_done";
  if (status === 401 || status === 403) return "forbidden";
  if (status === 404) return "not_found";
  return "unknown";
}

/**
 * Workflow-Dateien eines Ordners: Endung .yml oder .yaml, Groß- und Kleinschreibung zählt (ListWorkflows in
 * modules/actions/workflows.go)
 */
export const workflowFiles = (entries: { name?: string; type?: string }[]): string[] =>
  entries
    .filter((entry) => entry.type === "file" && /\.ya?ml$/.test(entry.name ?? ""))
    .map((entry) => entry.name ?? "")
    .sort((a, b) => a.localeCompare(b, "en"));

import type { Person } from "./types.ts";

/**
 * Daten der Seiten zu Forgejo Actions: Läufe, Jobs, Schritte und Logs. Wie src/lib/types.ts nur die Felder, die die
 * Oberfläche zeigt, ohne Abhängigkeit vom erzeugten Schema.
 */

/** Zustände aus models/actions/status.go; `unknown` auch für Werte, die Verzweigt nicht kennt */
export const RUN_STATUSES = [
  "unknown",
  "waiting",
  "running",
  "success",
  "failure",
  "cancelled",
  "skipped",
  "blocked",
] as const;

export type RunStatus = (typeof RUN_STATUSES)[number];

/** Endgültige Zustände (DoneStatuses in models/actions/status.go); erst dann lässt sich neu starten */
export const DONE_STATUSES: readonly RunStatus[] = ["success", "failure", "cancelled", "skipped"];

export const isDone = (status: RunStatus) => DONE_STATUSES.includes(status);

export type ActionRun = {
  id: number;
  /** Nummer im Repo (index_in_repo); Forgejo nutzt sie in der URL, die API die ID */
  number: number;
  title: string;
  /** Dateiname des Workflows, etwa ci.yml */
  workflow: string;
  event: string;
  /** Branch, Tag oder Pull Request in der Form, die Forgejo zeigt (prettyref) */
  ref: string;
  refDeleted: boolean;
  sha: string;
  actor: Person | null;
  status: RunStatus;
  createdAt: string;
  startedAt: string;
  stoppedAt: string;
  /** Dauer in Millisekunden; 0, solange der Lauf nicht begonnen hat */
  durationMs: number;
};

export type ActionStep = {
  number: number;
  name: string;
  status: RunStatus;
  startedAt: string;
  stoppedAt: string;
};

export type ActionJob = {
  id: number;
  name: string;
  status: RunStatus;
  attempt: number;
  needs: string[];
  runsOn: string[];
  /** Leer, solange kein Runner den Job angenommen hat */
  steps: ActionStep[];
  startedAt: string;
  stoppedAt: string;
};

/** Ein Artefakt eines Laufs; Name und Lauf zusammen bestimmen es (ListAggregatedArtifacts in models/actions/artifact.go) */
export type ActionArtifact = {
  id: number;
  name: string;
  /** Größe in Bytes, Summe aller Dateien */
  size: number;
  /** Abgelaufen: Forgejo hat die Dateien gelöscht, laden geht nicht mehr */
  expired: boolean;
  expiresAt: string;
};

export type ActionRunPage = {
  run: ActionRun;
  jobs: ActionJob[];
  /** Höchstens ARTIFACT_LIMIT, die neuesten zuerst */
  artifacts: ActionArtifact[];
  /** Darf neu starten und abbrechen (Schreibrecht; Forgejo prüft reqRepoWriter(unit.TypeActions)) */
  canWrite: boolean;
};

export type ActionRunList = {
  items: ActionRun[];
  total: number;
  page: number;
  limit: number;
  /** Workflow-Dateien auf dem Standard-Branch, für den Filter */
  workflows: string[];
};

/**
 * Arten der Eingaben eines Workflows, die Forgejo im Formular kennt (templates/repo/actions/dispatch.tmpl); fehlt die
 * Art oder kennt Forgejo sie nicht, nimmt Verzweigt ein Textfeld: Forgejo gibt jeden Wert als Text weiter.
 */
export const DISPATCH_INPUT_TYPES = ["string", "number", "boolean", "choice"] as const;

export type DispatchInputType = (typeof DISPATCH_INPUT_TYPES)[number];

/** Eine Eingabe unter `on.workflow_dispatch.inputs` (WorkflowDispatchInput im Runner, act/model/workflow.go) */
export type DispatchInput = {
  key: string;
  description: string;
  required: boolean;
  /** Als Text, wie Forgejo ihn liest; bei boolean „true“ oder „false“ */
  default: string;
  type: DispatchInputType;
  /** Nur bei choice */
  options: string[];
};

/** Ein Workflow, den man von Hand starten kann */
export type DispatchWorkflow = {
  /** Dateiname, etwa build.yml; so heißt er in der API */
  file: string;
  /** `name` aus der Datei, sonst leer */
  name: string;
  inputs: DispatchInput[];
};

/** Ein Stück einer Log-Zeile; `tone` aus den ANSI-Farben, nur als Token der Themes, nie als Wert */
export type LogSegment = { text: string; tone?: "added" | "deleted" | "warning" | "muted"; bold?: boolean };

export type LogLine = { segments: LogSegment[] };

export type JobLog =
  | { state: "none" }
  | {
      state: "ok";
      lines: LogLine[];
      /** Nur das Ende des Logs (LOG_TAIL_BYTES); der Anfang steht in Forgejo */
      truncated: boolean;
    };

/**
 * Welcher Job eines Laufs offen ist: der aus der URL (Stelle im Lauf ab 0, wie in Forgejo), sonst der erste
 * fehlgeschlagene, dann der erste laufende, sonst der erste.
 */
export function selectJob(jobs: Pick<ActionJob, "status">[], requested: number | undefined): number {
  if (requested !== undefined && requested >= 0 && requested < jobs.length) return requested;
  const failed = jobs.findIndex((job) => job.status === "failure");
  if (failed >= 0) return failed;
  const running = jobs.findIndex((job) => job.status === "running");
  return Math.max(0, running);
}

/**
 * Anfangswerte des Formulars: die Vorgaben aus der Datei. Ein Schalter ist an, wenn die Vorgabe „true“ ist, und
 * schickt sonst „false“, wie das Formular von Forgejo (templates/repo/actions/dispatch.tmpl).
 */
export function initialInputs(inputs: DispatchInput[]): Record<string, string> {
  return Object.fromEntries(
    inputs.map((input) => [input.key, input.type === "boolean" ? String(input.default === "true") : input.default]),
  );
}

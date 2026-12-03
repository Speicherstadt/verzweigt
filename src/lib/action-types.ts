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

export type ActionRunPage = {
  run: ActionRun;
  jobs: ActionJob[];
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

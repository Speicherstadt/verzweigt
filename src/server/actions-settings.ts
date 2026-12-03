import type {
  ActionRunner,
  ActionSecret,
  ActionsScope,
  ActionVariable,
  RunnerStatus,
} from "../lib/actions-settings.ts";
import { RUNNER_STATUSES } from "../lib/actions-settings.ts";
import type { components } from "./forgejo/schema.gen.ts";

/** Übersetzt Secrets, Variablen und Runner von Forgejo Actions für die Oberfläche */

type S = components["schemas"];

/**
 * Der Pfad der API vor /secrets, /variables und /runners. Owner, Repo und Organisation sind vorher als Name geprüft
 * (slugSchema), damit kein „..“ aus dem Pfad führt.
 */
export function actionsBase(scope: ActionsScope): string {
  switch (scope.kind) {
    case "repo":
      return `/repos/${encodeURIComponent(scope.owner)}/${encodeURIComponent(scope.repo)}/actions`;
    case "org":
      return `/orgs/${encodeURIComponent(scope.org)}/actions`;
    case "user":
      return "/user/actions";
  }
}

export const toActionSecret = (secret: S["Secret"]): ActionSecret => ({
  name: secret.name ?? "",
  createdAt: secret.created_at ?? "",
});

export const toActionVariable = (variable: S["ActionVariable"]): ActionVariable => ({
  name: variable.name ?? "",
  value: variable.data ?? "",
});

const runnerStatus = (value: string | undefined): RunnerStatus =>
  RUNNER_STATUSES.find((status) => status === value) ?? "offline";

/**
 * Mit `visible` liefert die Liste auch Runner der Organisation und der Instanz (FindRunnerOptions.WithVisible);
 * eigene haben auf der Ebene eines Repos eine repo_id, sonst eine owner_id (Editable in models/actions/runner.go).
 */
export function toActionRunner(runner: S["ActionRunner"], scope: ActionsScope): ActionRunner {
  const own = scope.kind === "repo" ? Boolean(runner.repo_id) : Boolean(runner.owner_id) && !runner.repo_id;
  return {
    id: runner.id ?? 0,
    name: runner.name ?? "",
    description: runner.description ?? "",
    status: runnerStatus(runner.status),
    version: runner.version ?? "",
    labels: runner.labels ?? [],
    ephemeral: runner.ephemeral ?? false,
    own,
  };
}

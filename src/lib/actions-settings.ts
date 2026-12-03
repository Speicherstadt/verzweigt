/**
 * Secrets, Variablen und Runner von Forgejo Actions, gemeinsam für Server und Browser. Sie liegen an einem Repo, an
 * einer Organisation oder bei der angemeldeten Person; die API ist auf allen drei Ebenen dieselbe (addActionsRoutes
 * in routers/api/v1/api.go).
 */

export type ActionsScope =
  | { kind: "repo"; owner: string; repo: string }
  | { kind: "org"; org: string }
  | { kind: "user" };

/** Anfang der Schlüssel in TanStack Query; ein Speichern lädt alles unter diesem Schlüssel neu */
export function actionsScopeKey(scope: ActionsScope): readonly string[] {
  switch (scope.kind) {
    case "repo":
      return ["settings", scope.owner, scope.repo, "actions"];
    case "org":
      return ["org-settings", scope.org, "actions"];
    case "user":
      return ["user-settings", "actions"];
  }
}

/** Name, Zeitpunkt; den Wert eines Secrets gibt Forgejo nie heraus (ListActionsSecrets in routers/api/v1/repo/action.go) */
export type ActionSecret = { name: string; createdAt: string };

export type ActionVariable = { name: string; value: string };

export const RUNNER_STATUSES = ["offline", "idle", "active"] as const;
export type RunnerStatus = (typeof RUNNER_STATUSES)[number];

export type ActionRunner = {
  id: number;
  name: string;
  description: string;
  status: RunnerStatus;
  version: string;
  labels: string[];
  ephemeral: boolean;
  /**
   * Der Runner gehört zu dieser Ebene; sonst ist er nur sichtbar (von der Organisation oder der Instanz) und lässt sich
   * hier nicht löschen (Editable in models/actions/runner.go)
   */
  own: boolean;
};

export type ActionsSettings = { secrets: ActionSecret[]; variables: ActionVariable[]; runners: ActionRunner[] };

/** Antwort auf das Registrieren: UUID und Token zeigt Forgejo nur dieses eine Mal (RegisterRunner) */
export type RegisteredRunner = { id: number; uuid: string; token: string };

/**
 * Namen von Secrets und Variablen wie Forgejo sie erlaubt (ValidateName in models/secret/secret.go): Buchstaben,
 * Ziffern und Unterstrich, nicht mit Ziffer oder FORGEJO_, GITEA_, GITHUB_ am Anfang; eine Variable heißt nicht CI
 * (envNameCIRegexMatch in services/actions/variables.go). Forgejo speichert sie in Großbuchstaben.
 */
const NAME = /^[A-Z_][A-Z0-9_]*$/i;
const RESERVED_PREFIX = /^(FORGEJO_|GITEA_|GITHUB_)/i;

export type NameProblem = "invalid" | "reserved" | null;

export function actionsNameProblem(name: string, kind: "secret" | "variable"): NameProblem {
  if (!NAME.test(name)) return "invalid";
  if (RESERVED_PREFIX.test(name) || (kind === "variable" && name.toUpperCase() === "CI")) return "reserved";
  return null;
}

export const isActionsName = (name: string, kind: "secret" | "variable") => actionsNameProblem(name, kind) === null;

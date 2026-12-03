/**
 * Webhooks eines Repos oder einer Organisation und Mirrors eines Repos, gemeinsam für Server und Browser. Die
 * Ereignisse folgen der API (addHook und editHook in routers/api/v1/utils/hook.go, für beide Ebenen dieselben), die
 * Abstände von Mirrors Go-Dauern (time.ParseDuration).
 */

/** Wo Webhooks liegen: an einem Repo (/repos/{owner}/{repo}/hooks) oder an einer Organisation (/orgs/{org}/hooks) */
export type HookScope = { kind: "repo"; owner: string; repo: string } | { kind: "org"; org: string };

/** Schlüssel der Liste in TanStack Query, neben den übrigen Einstellungen der Ebene */
export function hookScopeKey(scope: HookScope): readonly string[] {
  return scope.kind === "repo" ? ["settings", scope.owner, scope.repo, "hooks"] : ["org-settings", scope.org, "hooks"];
}

/**
 * Eine Test-Zustellung gibt es nur am Repo (POST /repos/{owner}/{repo}/hooks/{id}/tests); unter /orgs/{org}/hooks
 * fehlt sie (routers/api/v1/api.go, routers/api/v1/org/hook.go), ebenso im Forgejo-UI der Organisation
 */
export const canTestHooks = (scope: HookScope): scope is Extract<HookScope, { kind: "repo" }> => scope.kind === "repo";

/** Arten, die Verzweigt anlegt und bearbeitet; sie brauchen nur Adresse, Format und Secret. Andere zeigt die Liste. */
export const HOOK_TYPES = ["forgejo", "gitea"] as const;
export type HookType = (typeof HOOK_TYPES)[number];

export const HOOK_CONTENT_TYPES = ["json", "form"] as const;
export type HookContentType = (typeof HOOK_CONTENT_TYPES)[number];

/**
 * Ereignisse, die Anlegen und Bearbeiten gleich behandeln. Paket- und Workflow-Ereignisse setzt editHook nicht; sie
 * bleiben beim Bearbeiten, wie sie sind, und Verzweigt bietet sie nicht an.
 */
export const HOOK_EVENTS = [
  "create",
  "delete",
  "fork",
  "push",
  "repository",
  "release",
  "wiki",
  "issues",
  "issue_assign",
  "issue_label",
  "issue_milestone",
  "issue_comment",
  "pull_request",
  "pull_request_assign",
  "pull_request_label",
  "pull_request_milestone",
  "pull_request_comment",
  "pull_request_review",
  "pull_request_review_request",
  "pull_request_sync",
] as const;
export type HookEvent = (typeof HOOK_EVENTS)[number];

/** Nur Push, alle Ereignisse oder eine Auswahl, wie im Forgejo-UI */
export const HOOK_EVENT_MODES = ["push", "all", "choose"] as const;
export type HookEventMode = (typeof HOOK_EVENT_MODES)[number];

export type Webhook = {
  id: number;
  type: string;
  url: string;
  contentType: HookContentType;
  events: HookEvent[];
  branchFilter: string;
  active: boolean;
  updatedAt: string;
  /** Ob Verzweigt ihn bearbeiten kann, sonst öffnet „Bearbeiten“ Forgejo (webhookEditable) */
  editable: boolean;
};

export type WebhookInput = {
  url: string;
  contentType: HookContentType;
  mode: HookEventMode;
  events: HookEvent[];
  branchFilter: string;
  active: boolean;
};

const isHookEvent = (value: string): value is HookEvent => (HOOK_EVENTS as readonly string[]).includes(value);

/**
 * Die Ereignisse eines Hooks aus GET …/hooks (EventsArray in models/webhook/webhook.go). „issues“ und
 * „pull_request“ heißen dort nur das Ereignis selbst; ein Review kommt als approved, rejected und comment.
 */
export function eventsFromApi(events: readonly string[]): HookEvent[] {
  const result = new Set<HookEvent>();
  for (const event of events) {
    if (event === "pull_request_review_approved" || event === "pull_request_review_rejected") {
      result.add("pull_request_review");
    } else if (isHookEvent(event)) {
      result.add(event);
    }
  }
  return HOOK_EVENTS.filter((event) => result.has(event));
}

/**
 * Ereignisse, die editHook nicht setzt (routers/api/v1/utils/hook.go): Pakete, Actions-Läufe und Workflows. Nennt
 * GET …/hooks sie alle, hat der Hook im Forgejo-UI „Alle Ereignisse“ (SendEverything, HasPackageEvent in
 * models/webhook/webhook.go); editHook setzte das zurück und der Hook verlöre sie.
 */
const NOT_EDITED_EVENTS = [
  "package",
  "action_run_failure",
  "action_run_success",
  ...["blocked", "cancelled", "failure", "running", "skipped", "success", "waiting"].flatMap((state) => [
    `workflow_run_${state}`,
    `workflow_job_${state}`,
  ]),
];

/**
 * Forgejo und Gitea bearbeitet Verzweigt, andere Arten brauchen eigene Felder. Einen Hook für alle Ereignisse lässt es
 * Forgejo, weil die API die Paket- und Workflow-Ereignisse beim Bearbeiten verwürfe.
 */
export function webhookEditable(type: string, apiEvents: readonly string[]): boolean {
  if (!(HOOK_TYPES as readonly string[]).includes(type)) return false;
  return !NOT_EDITED_EVENTS.every((event) => apiEvents.includes(event));
}

export function eventMode(events: readonly HookEvent[]): HookEventMode {
  if (events.length === 1 && events[0] === "push") return "push";
  if (HOOK_EVENTS.every((event) => events.includes(event))) return "all";
  return "choose";
}

/**
 * Die Ereignisse für CreateHookOption und EditHookOption. „issues“ schaltet dort alle Issue-Ereignisse ein, nur das
 * Ereignis selbst heißt „issues_only“ (issuesHook), ebenso „pull_request_only“ (pullHook).
 */
export function eventsToApi(mode: HookEventMode, events: readonly HookEvent[]): string[] {
  if (mode === "push") return ["push"];
  const chosen = mode === "all" ? HOOK_EVENTS : HOOK_EVENTS.filter((event) => events.includes(event));
  return chosen.map((event) =>
    event === "issues" ? "issues_only" : event === "pull_request" ? "pull_request_only" : event,
  );
}

export type PushMirror = {
  remoteName: string;
  address: string;
  /** Go-Dauer wie „8h0m0s“; „0s“ heißt: nur bei Commits oder von Hand */
  interval: string;
  syncOnCommit: boolean;
  lastUpdate: string;
  lastError: string;
  createdAt: string;
};

export type PushMirrorInput = {
  address: string;
  username: string;
  password: string;
  interval: string;
  syncOnCommit: boolean;
};

/** Eine Dauer, die time.ParseDuration versteht, beschränkt auf Stunden, Minuten und Sekunden: „8h“, „1h30m“, „0“ */
export const DURATION = /^(?:0|(?:\d+(?:\.\d+)?[hms])+)$/;

/** „8h0m0s“ → „8h“, „1h30m0s“ → „1h30m“, „0s“ → „0“: so, wie man es eingibt; Unbekanntes bleibt, wie es ist */
export function formatDuration(value: string): string {
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?$/.exec(value);
  if (!match || value === "") return value;
  const [, hours, minutes, seconds] = match;
  const parts = [
    [hours, "h"],
    [minutes, "m"],
    [seconds, "s"],
  ].filter(([amount]) => amount !== undefined && Number(amount) !== 0);
  return parts.length > 0 ? parts.map(([amount, unit]) => `${Number(amount)}${unit}`).join("") : "0";
}

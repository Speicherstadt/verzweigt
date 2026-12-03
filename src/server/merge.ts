import type { AutoMerge } from "../lib/merge-types.ts";
import type { UpdateStyle } from "../lib/settings-types.ts";
import { MERGE_STYLES, type MergeStyle, type TimelineItem } from "../lib/types.ts";
import type { components } from "./forgejo/schema.gen.ts";

/** Merge, Auto-Merge und Branch aktualisieren: Varianten des Repos und die Antworten von Forgejo als eigene Gründe */

type S = components["schemas"];

/**
 * Merge-Varianten, die das Repo erlaubt (allow_* in modules/structs/repo.go), in der Reihenfolge von Forgejo; die
 * Voreinstellung ist default_merge_style, wenn erlaubt, sonst die erste.
 */
export function mergeStyles(repo: S["Repository"]): { styles: MergeStyle[]; preferred: MergeStyle } {
  const allowed: Record<MergeStyle, boolean | undefined> = {
    merge: repo.allow_merge_commits,
    rebase: repo.allow_rebase,
    "rebase-merge": repo.allow_rebase_explicit,
    squash: repo.allow_squash_merge,
    "fast-forward-only": repo.allow_fast_forward_only_merge,
  };
  const styles = MERGE_STYLES.filter((style) => allowed[style]);
  const wanted = repo.default_merge_style as MergeStyle;
  return { styles, preferred: styles.includes(wanted) ? wanted : (styles[0] ?? "merge") };
}

export type MergeFailure =
  | "conflict"
  | "draft"
  | "not_allowed"
  | "blocked"
  | "outdated"
  | "already_merged"
  | "already_scheduled"
  | "unknown";

/** Text einer Fehlerantwort: Forgejo schickt nur das dritte Argument von ctx.Error als `message` (services/context/api.go) */
export function messageOf(body: string): string {
  try {
    const value: unknown = JSON.parse(body);
    if (value && typeof value === "object" && "message" in value && typeof value.message === "string")
      return value.message;
  } catch {
    // kein JSON: der Text selbst
  }
  return body;
}

/**
 * Ob Forgejo den Merge nur abgelehnt hat, weil es den Pull Request gerade (neu) prüft: Dann heißt es „Please try
 * again later“ (ErrNotMergeableState, auch während `pr.IsChecking()`, services/pull/check.go), und ein zweiter
 * Versuch kurz danach gelingt. Bei einem echten Konflikt bleibt die Antwort dieselbe.
 */
export function mergeIsPending(status: number, body: string): boolean {
  return status === 405 && messageOf(body).toLowerCase().includes("try again later");
}

/** Ruft `attempt` bis zu `tries`-mal auf, solange `again` zutrifft, mit `wait` dazwischen; liefert das letzte Ergebnis */
export async function retrying<T>(
  attempt: () => Promise<T>,
  again: (result: T) => boolean,
  { tries, wait }: { tries: number; wait: () => Promise<void> },
): Promise<T> {
  let result = await attempt();
  for (let n = 1; n < tries && again(result); n++) {
    await wait();
    result = await attempt();
  }
  return result;
}

/**
 * Grund eines abgelehnten Merges nach Status und Text (MergePullRequest in routers/api/v1/repo/pull.go). Bei
 * Konflikten heißt er nur „Please try again later“, „bereits gemergt“ kommt ohne Text, Schutzregeln als
 * „not allowed to merge [reason: …]“ (ErrDisallowedToMerge in models/error.go). `branch_kept`: gemergt, nur der
 * Branch ließ sich danach nicht löschen (403, geschützt oder Standard-Branch).
 */
export function mergeFailure(status: number, body: string): MergeFailure | "branch_kept" {
  const text = messageOf(body).toLowerCase();
  if (status === 405) {
    if (text === "") return "already_merged";
    if (text.includes("user not allowed to merge")) return "not_allowed";
    if (text.includes("work in progress")) return "draft";
    if (text.includes("try again later")) return "conflict";
    if (
      text.includes("not allowed to merge [reason") ||
      text.includes("won't sign") ||
      text.includes("would not be signed") ||
      text.includes("merge style")
    )
      return "blocked";
  }
  if (status === 403 && text.includes("head branch")) return "branch_kept";
  if (status === 409 && text.includes("out of date")) return "outdated";
  // ErrAlreadyScheduledToAutoMerge (models/pull/automerge.go): „is already scheduled to auto merge when checks succeed“
  if (status === 409 && text.includes("already scheduled")) return "already_scheduled";
  // Konflikt beim Merge selbst: ErrMergeConflicts, ErrRebaseConflicts und Co. als JSON ohne `message`, mit `Style`
  if (status === 409 && /"style"\s*:/i.test(body)) return "conflict";
  if (status === 401 || status === 403) return "not_allowed";
  return "unknown";
}

/**
 * Der geplante Auto-Merge, wie ihn die API zeigt: nur als Eintrag der Timeline (`pull_scheduled_merge` und
 * `pull_cancel_scheduled_merge`, models/issues/comment.go); ein Feld am Pull Request gibt es nicht. Es gilt der
 * letzte Eintrag. Merged Forgejo, löscht es den Plan ohne Eintrag (handlePullRequestAutoMerge in
 * services/automerge/automerge.go); ein gemergter Pull Request zeigt den Plan deshalb nicht mehr.
 */
export function scheduledAutoMerge(timeline: TimelineItem[]): AutoMerge | null {
  const last = timeline.findLast((item) => item.kind === "auto_merge");
  return last?.added ? { by: last.actor, at: last.createdAt } : null;
}

/**
 * Ob der Ziel-Branch Commits hat, die dem Pull Request fehlen: `merge_base` setzt die Prüfung von Forgejo (`git
 * merge-base` in testPatch, services/pull/patch.go), `base.sha` ist die Spitze des Ziel-Branches (ToAPIPullRequest in
 * services/convert/pull.go). Nach einem Push in den Ziel-Branch stimmt das sofort; nach dem Aktualisieren erst, wenn
 * Forgejo neu geprüft hat.
 */
export function isBehind(pull: Pick<S["PullRequest"], "base" | "merge_base">): boolean {
  const tip = pull.base?.sha ?? "";
  const mergeBase = pull.merge_base ?? "";
  return tip !== "" && mergeBase !== "" && tip !== mergeBase;
}

/**
 * Wie sich der Branch aktualisieren lässt: Merge immer, Rebase nur, wenn das Repo es erlaubt (`allow_rebase_update`)
 * und der Branch im selben Repo liegt. Forgejo fragt die Einstellung des Repos ab, in dem der Branch liegt, und
 * verbietet Rebase auf geschützten Branches (IsUserAllowedToUpdate in services/pull/update.go); das prüft Forgejo.
 */
export function updateStyles(
  repo: Pick<S["Repository"], "allow_rebase_update" | "default_update_style">,
  sameRepo: boolean,
): { styles: UpdateStyle[]; preferred: UpdateStyle } {
  const styles: UpdateStyle[] = repo.allow_rebase_update && sameRepo ? ["merge", "rebase"] : ["merge"];
  const wanted = repo.default_update_style as UpdateStyle;
  return { styles, preferred: styles.includes(wanted) ? wanted : "merge" };
}

export type UpdateFailure = "conflict" | "not_allowed" | "closed" | "unknown";

/**
 * Grund eines abgelehnten „Branch aktualisieren“ (UpdatePullRequest in routers/api/v1/repo/pull.go): 403 ohne Text,
 * wenn die Person nicht in den Branch pushen darf oder Rebase nicht erlaubt ist, 409 bei Konflikten („merge failed
 * because of conflict“, „rebase failed because of conflict“), 422, wenn der Pull Request gemergt oder geschlossen ist.
 */
export function updateFailure(status: number): UpdateFailure {
  if (status === 401 || status === 403) return "not_allowed";
  if (status === 409) return "conflict";
  if (status === 422) return "closed";
  return "unknown";
}

export type CancelAutoMergeFailure = "not_scheduled" | "not_allowed" | "unknown";

/**
 * Grund eines abgelehnten Abbruchs (CancelScheduledAutoMerge in routers/api/v1/repo/pull.go): 404, wenn nichts
 * geplant ist (auch, wenn Forgejo schon gemergt oder einen fehlgeschlagenen Auto-Merge verworfen hat), 403, wenn
 * jemand anderes geplant hat und die Person nicht mergen darf (RemoveScheduledAutoMerge in
 * services/automerge/automerge.go).
 */
export function cancelAutoMergeFailure(status: number): CancelAutoMergeFailure {
  if (status === 404) return "not_scheduled";
  if (status === 401 || status === 403) return "not_allowed";
  return "unknown";
}

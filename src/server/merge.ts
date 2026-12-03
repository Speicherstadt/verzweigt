import { MERGE_STYLES, type MergeStyle } from "../lib/types.ts";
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

export type MergeFailure = "conflict" | "draft" | "not_allowed" | "blocked" | "outdated" | "already_merged" | "unknown";

/** Text einer Fehlerantwort: Forgejo schickt nur das dritte Argument von ctx.Error als `message` (services/context/api.go) */
function messageOf(body: string): string {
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
  // Konflikt beim Merge selbst: ErrMergeConflicts, ErrRebaseConflicts und Co. als JSON ohne `message`, mit `Style`
  if (status === 409 && /"style"\s*:/i.test(body)) return "conflict";
  if (status === 401 || status === 403) return "not_allowed";
  return "unknown";
}

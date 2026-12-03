import { hunkEndLine } from "../lib/diff.ts";
import { isWaitingOn, officialApprovals, reviewStatus } from "../lib/pull-filters.ts";
import {
  type Branch,
  type Check,
  type CheckState,
  MERGE_STYLES,
  type MergeStyle,
  type Pull,
  type PullSummary,
  type Review,
  type ReviewComment,
  type ReviewState,
  type ReviewThread,
} from "../lib/types.ts";
import type { components } from "./forgejo/schema.gen.ts";
import { toLabel, toPerson } from "./issues.ts";

/** Übersetzt Pull Requests, Reviews, Zeilenkommentare und Prüfungen von Forgejo in die Typen der Oberfläche */

type S = components["schemas"];

/**
 * Ist der Branch gelöscht, setzt Forgejo `ref` auf refs/pull/N/head; der Name steht dann nur noch in `label`
 * (services/convert/pull.go). Ohne Repo ist der Fork gelöscht.
 */
export function toBranch(branch: S["PRBranchInfo"] | undefined): Branch {
  const ref = branch?.ref ?? "";
  const deleted = ref.startsWith("refs/pull/");
  return {
    owner: branch?.repo?.owner?.login ?? "",
    repo: branch?.repo?.name ?? "",
    ref: deleted ? (branch?.label ?? ref) : ref,
    sha: branch?.sha ?? "",
    exists: !deleted && Boolean(branch?.repo),
  };
}

/** Die Teile eines Pull Requests, die ein Issue nicht hat */
export const toPullParts = (pull: S["PullRequest"]): Omit<Pull, keyof import("../lib/types.ts").Issue> => ({
  head: toBranch(pull.head),
  base: toBranch(pull.base),
  mergedAt: pull.merged_at ?? "",
  mergedBy: pull.merged_by ? toPerson(pull.merged_by) : null,
  mergeable: pull.mergeable ?? false,
  mergeCommitSha: pull.merge_commit_sha ?? "",
  additions: pull.additions ?? 0,
  deletions: pull.deletions ?? 0,
  changedFiles: pull.changed_files ?? 0,
});

/**
 * Was die Liste je offenem Pull Request zusätzlich lädt: kombinierter Status des Kopf-Commits, Reviews und die
 * Pflicht-Zustimmungen des Ziel-Branches
 */
export type PullDetails = { checks: CheckState | ""; reviews: Review[]; requiredApprovals: number };

/**
 * Eine Zeile der Liste aus GET …/pulls oder …/pulls/{index}; ohne `details` (geschlossen) bleiben Prüfungen und Reviews
 * leer. Team-Anfragen stehen in `requested_reviewers_teams`, bis ein Mitglied zustimmt oder ablehnt (SubmitReview in
 * models/issues/review.go); persönliche Anfragen kommen aus den Reviews (isWaitingOn).
 */
export function toPullSummary(
  path: { owner: string; repo: string },
  pull: S["PullRequest"],
  details: PullDetails | null,
  viewer: { login: string; teams: number[] } | null,
): PullSummary {
  const requestedTeams = (pull.requested_reviewers_teams ?? []).map((team) => team.id ?? 0);
  return {
    ...path,
    number: pull.number ?? 0,
    title: pull.title ?? "",
    state: pull.state === "closed" ? "closed" : "open",
    author: toPerson(pull.user),
    labels: (pull.labels ?? []).map(toLabel),
    milestone: pull.milestone ? { id: pull.milestone.id ?? 0, title: pull.milestone.title ?? "" } : null,
    assignees: (pull.assignees ?? []).map(toPerson),
    comments: pull.comments ?? 0,
    isPull: true,
    merged: pull.merged ?? false,
    draft: pull.draft ?? false,
    createdAt: pull.created_at ?? "",
    updatedAt: pull.updated_at ?? "",
    closedAt: pull.closed_at ?? "",
    mergeable: pull.mergeable ?? false,
    checks: details?.checks ?? "",
    review: details ? reviewStatus(details.reviews) : "none",
    approvals: details ? officialApprovals(details.reviews) : 0,
    requiredApprovals: details?.requiredApprovals ?? 0,
    // Eigene Pull Requests nie, auch nicht über ein angefragtes Team (applyReviewRequestedCondition in
    // models/issues/issue_search.go); zustimmen darf die Autorin nicht
    waitingOnViewer:
      details && viewer?.login !== pull.user?.login
        ? isWaitingOn({ reviews: details.reviews, requestedTeams }, viewer)
        : false,
    additions: pull.additions ?? 0,
    deletions: pull.deletions ?? 0,
    changedFiles: pull.changed_files ?? 0,
  };
}

const REVIEW_STATES: Record<string, ReviewState> = {
  APPROVED: "approved",
  REQUEST_CHANGES: "changes_requested",
  COMMENT: "commented",
  REQUEST_REVIEW: "request_review",
  PENDING: "pending",
};

/** Ein Review; offene Entwürfe (PENDING) sieht nur, wer sie schreibt, Verzweigt zeigt sie nicht */
export function toReview(review: S["PullReview"]): Review | null {
  const state = REVIEW_STATES[review.state ?? ""];
  if (!state || state === "pending") return null;
  return {
    id: review.id ?? 0,
    author: toPerson(review.user),
    state,
    stale: review.stale ?? false,
    dismissed: review.dismissed ?? false,
    official: review.official ?? false,
    submittedAt: review.submitted_at ?? "",
  };
}

export const toReviewComment = (comment: S["PullReviewComment"]): ReviewComment => ({
  id: comment.id ?? 0,
  author: toPerson(comment.user),
  body: comment.body ?? "",
  bodyHtml: "",
  createdAt: comment.created_at ?? "",
  updatedAt: comment.updated_at ?? "",
});

/**
 * Gruppiert die Zeilenkommentare wie Forgejo (insertComment in models/issues/comment_code.go): je Review, Datei und
 * angezeigter Zeile ein Faden. Die API liefert die Zeile in `position` (neue Seite) oder `original_position` (alte
 * Seite, ToPullReviewComment in services/convert/pull_review.go), aber im per Blame gefundenen Commit; maßgeblich ist
 * deshalb die letzte Zeile des Ausschnitts (`hunkEndLine`), die Position nur, wenn der Ausschnitt fehlt.
 */
export function toThreads(comments: S["PullReviewComment"][]): ReviewThread[] {
  const threads = new Map<string, ReviewThread>();
  for (const comment of comments) {
    const side = comment.original_position ? "old" : "new";
    const line =
      hunkEndLine(comment.diff_hunk ?? "", side) ??
      (comment.original_position || comment.position || 0) + (comment.extra_lines_count ?? 0);
    const key = `${comment.pull_request_review_id}\u0000${comment.path}\u0000${side}\u0000${line}`;
    const existing = threads.get(key);
    if (existing) {
      existing.comments.push(toReviewComment(comment));
      if (comment.resolver) existing.resolvedBy = toPerson(comment.resolver);
      continue;
    }
    threads.set(key, {
      id: comment.id ?? 0,
      reviewId: comment.pull_request_review_id ?? 0,
      path: comment.path ?? "",
      side,
      line,
      diffHunk: comment.diff_hunk ?? "",
      resolvedBy: comment.resolver ? toPerson(comment.resolver) : null,
      comments: [toReviewComment(comment)],
    });
  }
  return [...threads.values()];
}

const CHECK_STATES = new Set<CheckState>(["pending", "success", "error", "failure", "warning"]);

const toCheckState = (state: string | undefined): CheckState =>
  CHECK_STATES.has(state as CheckState) ? (state as CheckState) : "pending";

/** Nur Links mit http(s); target_url setzt, wer den Status meldet */
const safeUrl = (url: string | undefined) => (url && /^https?:\/\//i.test(url) ? url : "");

/** Prüfungen am Kopf-Commit (GET …/commits/{ref}/status): je Kontext der neueste Status */
export function toChecks(status: S["CombinedStatus"] | null): { state: CheckState | ""; items: Check[] } {
  const items = (status?.statuses ?? []).map(
    (item): Check => ({
      context: item.context ?? "",
      state: toCheckState(item.status),
      description: item.description ?? "",
      url: safeUrl(item.target_url),
    }),
  );
  return { state: items.length > 0 ? toCheckState(status?.state) : "", items };
}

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

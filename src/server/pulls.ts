import {
  type Branch,
  type Check,
  type CheckState,
  MERGE_STYLES,
  type MergeStyle,
  type Pull,
  type Review,
  type ReviewComment,
  type ReviewState,
  type ReviewThread,
} from "../lib/types.ts";
import type { components } from "./forgejo/schema.gen.ts";
import { toPerson } from "./issues.ts";

/** Übersetzt Pull Requests, Reviews, Zeilenkommentare und Prüfungen von Forgejo in die Typen der Oberfläche */

type S = components["schemas"];

const toBranch = (branch: S["PRBranchInfo"] | undefined): Branch => ({
  owner: branch?.repo?.owner?.login ?? "",
  repo: branch?.repo?.name ?? "",
  ref: branch?.ref ?? "",
  sha: branch?.sha ?? "",
});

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
 * Seite, ToPullReviewComment in services/convert/pull_review.go); angezeigt wird die letzte Zeile eines Bereichs.
 */
export function toThreads(comments: S["PullReviewComment"][]): ReviewThread[] {
  const threads = new Map<string, ReviewThread>();
  for (const comment of comments) {
    const side = comment.original_position ? "old" : "new";
    const line = (comment.original_position || comment.position || 0) + (comment.extra_lines_count ?? 0);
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

/**
 * Grund eines abgelehnten Merges. Forgejo antwortet mit 405 oder 409 und einem Text je Grund (MergePullRequest in
 * routers/api/v1/repo/pull.go); bei Konflikten heißt er nur „Please try again later“.
 */
export function mergeFailure(status: number, message: string): MergeFailure {
  const text = message.toLowerCase();
  if (status === 405) {
    if (text.includes("not allowed to merge")) return "not_allowed";
    if (text.includes("already merged")) return "already_merged";
    if (text.includes("work in progress")) return "draft";
    if (text.includes("try again later") || text.includes("not in mergeable state")) return "conflict";
    if (text.includes("not ready") || text.includes("protected branch") || text.includes("merge style"))
      return "blocked";
  }
  if (status === 409 && text.includes("out of date")) return "outdated";
  if (status === 401 || status === 403) return "not_allowed";
  return "unknown";
}

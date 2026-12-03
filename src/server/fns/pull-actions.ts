import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { UPDATE_STYLES } from "../../lib/settings-types.ts";
import { MERGE_STYLES } from "../../lib/types.ts";
import { currentSession } from "../auth/session.ts";
import { call, callNoContent, forgejo } from "../forgejo/client.ts";
import {
  type CancelAutoMergeFailure,
  cancelAutoMergeFailure,
  type MergeFailure,
  mergeFailure,
  mergeIsPending,
  retrying,
  type UpdateFailure,
  updateFailure,
} from "../merge.ts";
import { discardAddedComments, ownPendingReview } from "../pending-review.ts";
import { unwrap } from "./shared.ts";

/**
 * Schreibende Aufrufe für Pull Requests im Namen der angemeldeten Person; Forgejo prüft Rechte und Schutzregeln.
 * Kommentare, Titel, Labels und Schließen gehen über die Aufrufe der Issues (src/server/fns/issue-actions.ts).
 */

const name = z.string().min(1).max(100);
const pullSchema = z.object({ owner: name, repo: name, number: z.number().int().min(1) });
const sha = z.string().regex(/^[0-9a-f]{40,64}$/i);
const body = z.string().max(65_535);
/** Versuche, solange Forgejo den Pull Request noch prüft (je eine Sekunde Abstand) */
const MERGE_TRIES = 6;

async function requireSession() {
  const session = await currentSession();
  if (!session) return unwrap<never>({ ok: false, error: "forbidden" });
  return session;
}

/** Ein Aufruf, dessen Ablehnung als Grund zurückgeht; ist Forgejo nicht erreichbar, ein Fehler wie überall */
async function reach<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    console.error("Forgejo unreachable:", error instanceof Error ? error.message : error);
    return unwrap<never>({ ok: false, error: "unavailable" });
  }
}

export const REVIEW_EVENTS = ["COMMENT", "APPROVED", "REQUEST_CHANGES"] as const;

const lineComment = z.object({
  path: z.string().min(1).max(4096),
  side: z.enum(["old", "new"]),
  line: z.number().int().min(1),
  body: body.min(1),
});

export type LineComment = z.infer<typeof lineComment>;

/**
 * Sendet ein Review mit allen Zeilenkommentaren in einem Aufruf (CreatePullReview in
 * routers/api/v1/repo/pull_review.go). `commitId` ist der Kopf, den die Person gesehen hat; Forgejo markiert das
 * Review als veraltet, wenn sich der Diff seitdem geändert hat.
 */
export const submitReview = createServerFn({ method: "POST" })
  .validator(
    pullSchema.extend({
      event: z.enum(REVIEW_EVENTS),
      body,
      commitId: sha,
      comments: z.array(lineComment).max(200),
    }),
  )
  .handler(async ({ data }): Promise<void> => {
    const { viewer } = await requireSession();
    const path = { owner: data.owner, repo: data.repo, index: data.number };
    const before = data.comments.length > 0 ? await ownPendingReview(path, viewer.login) : null;
    const result = await call(() =>
      forgejo().POST("/repos/{owner}/{repo}/pulls/{index}/reviews", {
        params: { path },
        body: {
          event: data.event,
          body: data.body,
          commit_id: data.commitId,
          comments: data.comments.map((comment) => ({
            path: comment.path,
            body: comment.body,
            ...(comment.side === "old" ? { old_position: comment.line } : { new_position: comment.line }),
          })),
        },
      }),
    );
    if (!result.ok && data.comments.length > 0) await discardAddedComments(path, viewer.login, before);
    unwrap(result);
  });

export type MergeResult = { ok: true; scheduled: boolean } | { ok: false; reason: MergeFailure };

/**
 * Merged mit der gewählten Variante. `headCommitId` verhindert, dass ein inzwischen gepushter Commit ungesehen
 * mitkommt (Forgejo antwortet dann 409 „head out of date“). Abgelehnte Merges kommen als Grund zurück, nicht als Fehler.
 *
 * Mit `whenChecksSucceed` plant Forgejo einen Auto-Merge und antwortet 201 (MergePullRequest in
 * routers/api/v1/repo/pull.go); gemergt wird, sobald die Pflicht-Prüfungen des Branch-Schutzes grün sind, und zwar
 * der Kopf, der dann gilt: `head_commit_id` wirkt nur beim sofortigen Merge. Vorher prüft Forgejo dasselbe wie beim
 * Merge, außer dem Branch-Schutz; „Please try again later“ wiederholt sich deshalb auch hier.
 */
export const mergePull = createServerFn({ method: "POST" })
  .validator(
    pullSchema.extend({
      style: z.enum(MERGE_STYLES),
      headCommitId: sha,
      title: z.string().max(255).default(""),
      message: body.default(""),
      deleteBranch: z.boolean().default(false),
      whenChecksSucceed: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }): Promise<MergeResult> => {
    await requireSession();
    try {
      const merge = () =>
        forgejo().POST("/repos/{owner}/{repo}/pulls/{index}/merge", {
          params: { path: { owner: data.owner, repo: data.repo, index: data.number } },
          body: {
            Do: data.style,
            head_commit_id: data.headCommitId,
            MergeTitleField: data.title || undefined,
            MergeMessageField: data.message || undefined,
            delete_branch_after_merge: data.deleteBranch,
            merge_when_checks_succeed: data.whenChecksSucceed || undefined,
          },
          parseAs: "text",
        });
      // openapi-fetch liest Fehler trotz parseAs "text" als JSON, wenn sie so aussehen
      const textOf = (error: unknown) => (typeof error === "string" ? error : JSON.stringify(error ?? ""));
      // Prüft Forgejo den Pull Request gerade, etwa nach einem Push in den Ziel-Branch, ein paar Sekunden warten
      const { response, error } = await retrying(merge, (r) => mergeIsPending(r.response.status, textOf(r.error)), {
        tries: MERGE_TRIES,
        wait: () => new Promise((resolve) => setTimeout(resolve, 1000)),
      });
      if (response.ok) return { ok: true, scheduled: response.status === 201 };
      const text = textOf(error);
      if (response.status >= 500) console.error(`Forgejo ${response.status} beim Merge`);
      const reason = mergeFailure(response.status, text);
      // Gemergt ist; der Branch bleibt stehen und ist in der Liste der Branches zu sehen
      return reason === "branch_kept" ? { ok: true, scheduled: false } : { ok: false, reason };
    } catch (error) {
      console.error("Forgejo unreachable:", error instanceof Error ? error.message : error);
      unwrap({ ok: false, error: "unavailable" });
      return { ok: false, reason: "unknown" };
    }
  });

export type CancelAutoMergeResult = { ok: true } | { ok: false; reason: CancelAutoMergeFailure };

/** Bricht einen geplanten Auto-Merge ab (`DELETE …/pulls/{index}/merge`, CancelScheduledAutoMerge) */
export const cancelAutoMerge = createServerFn({ method: "POST" })
  .validator(pullSchema)
  .handler(async ({ data }): Promise<CancelAutoMergeResult> => {
    await requireSession();
    const { response } = await reach(() =>
      forgejo().DELETE("/repos/{owner}/{repo}/pulls/{index}/merge", {
        params: { path: { owner: data.owner, repo: data.repo, index: data.number } },
        parseAs: "text",
      }),
    );
    if (response.ok) return { ok: true };
    if (response.status >= 500) console.error(`Forgejo ${response.status} beim Auto-Merge`);
    return { ok: false, reason: cancelAutoMergeFailure(response.status) };
  });

export type UpdateBranchResult = { ok: true } | { ok: false; reason: UpdateFailure };

/**
 * Holt den Ziel-Branch in den Branch des Pull Requests, per Merge oder Rebase (`POST …/pulls/{index}/update`,
 * UpdatePullRequest in routers/api/v1/repo/pull.go). Ist der Branch schon aktuell, antwortet Forgejo ebenfalls 200.
 */
export const updateBranch = createServerFn({ method: "POST" })
  .validator(pullSchema.extend({ style: z.enum(UPDATE_STYLES) }))
  .handler(async ({ data }): Promise<UpdateBranchResult> => {
    await requireSession();
    const { response } = await reach(() =>
      forgejo().POST("/repos/{owner}/{repo}/pulls/{index}/update", {
        params: { path: { owner: data.owner, repo: data.repo, index: data.number }, query: { style: data.style } },
        parseAs: "text",
      }),
    );
    if (response.ok) return { ok: true };
    if (response.status >= 500) console.error(`Forgejo ${response.status} beim Update`);
    return { ok: false, reason: updateFailure(response.status) };
  });

/**
 * Löscht einen Zeilenkommentar eines Reviews. Der allgemeine Aufruf für Kommentare lässt Zeilenkommentare stehen und
 * antwortet trotzdem mit 204 (deleteIssueComment prüft den Typ, routers/api/v1/repo/issue_comment.go); dieser hier
 * löscht nur sie (DeletePullReviewComment in routers/api/v1/repo/pull_review.go). Rechte wie beim Kommentar.
 */
export const deleteReviewComment = createServerFn({ method: "POST" })
  .validator(pullSchema.extend({ reviewId: z.number().int().min(1), id: z.number().int().min(1) }))
  .handler(async ({ data }): Promise<void> => {
    await requireSession();
    unwrap(
      await callNoContent(() =>
        forgejo().DELETE("/repos/{owner}/{repo}/pulls/{index}/reviews/{id}/comments/{comment}", {
          params: {
            path: { owner: data.owner, repo: data.repo, index: data.number, id: data.reviewId, comment: data.id },
          },
        }),
      ),
    );
  });

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MERGE_STYLES } from "../../lib/types.ts";
import { currentSession } from "../auth/session.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { type MergeFailure, mergeFailure, mergeIsPending, retrying } from "../merge.ts";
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

export type MergeResult = { ok: true } | { ok: false; reason: MergeFailure };

/**
 * Merged mit der gewählten Variante. `headCommitId` verhindert, dass ein inzwischen gepushter Commit ungesehen
 * mitkommt (Forgejo antwortet dann 409 „head out of date“). Abgelehnte Merges kommen als Grund zurück, nicht als Fehler.
 */
export const mergePull = createServerFn({ method: "POST" })
  .validator(
    pullSchema.extend({
      style: z.enum(MERGE_STYLES),
      headCommitId: sha,
      title: z.string().max(255).default(""),
      message: body.default(""),
      deleteBranch: z.boolean().default(false),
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
      if (response.ok) return { ok: true };
      const text = textOf(error);
      if (response.status >= 500) console.error(`Forgejo ${response.status} beim Merge`);
      const reason = mergeFailure(response.status, text);
      // Gemergt ist; der Branch bleibt stehen und ist in der Liste der Branches zu sehen
      return reason === "branch_kept" ? { ok: true } : { ok: false, reason };
    } catch (error) {
      console.error("Forgejo unreachable:", error instanceof Error ? error.message : error);
      unwrap({ ok: false, error: "unavailable" });
      return { ok: false, reason: "unknown" };
    }
  });

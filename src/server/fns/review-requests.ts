import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { ReviewRequestResult } from "../../lib/branch-types.ts";
import type { Person } from "../../lib/types.ts";
import { currentSession } from "../auth/session.ts";
import { refusable, reviewerCandidates, reviewRequestFailure } from "../branches.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { unwrap } from "./shared.ts";

/**
 * Reviews anfordern und Anfragen zurücknehmen (CreateReviewRequests und DeleteReviewRequests in
 * routers/api/v1/repo/pull_review.go). Wer Anfragen ändern darf, prüft Forgejo (IsValidReviewRequest in
 * services/issue/assignee.go). Nur Personen: `GET …/reviewers` nennt keine Teams (GetReviewers in
 * routers/api/v1/repo/collaborators.go gibt ToUsers zurück).
 */

const name = z.string().min(1).max(100);
const pullSchema = z.object({ owner: name, repo: name, number: z.number().int().min(1) });

async function requireSession() {
  if (!(await currentSession())) unwrap({ ok: false, error: "forbidden" });
}

/** Wen die Person anfragen kann, ohne die Autorin des Pull Requests */
export const listReviewerCandidates = createServerFn({ method: "GET" })
  .validator(z.object({ owner: name, repo: name, author: z.string().max(100) }))
  .handler(async ({ data }): Promise<Person[]> => {
    await requireSession();
    const users = await call(() =>
      forgejo().GET("/repos/{owner}/{repo}/reviewers", { params: { path: { owner: data.owner, repo: data.repo } } }),
    );
    return reviewerCandidates(unwrap(users), data.author);
  });

/** Fordert ein Review an (`add`) oder nimmt die Anfrage zurück */
export const setReviewRequest = createServerFn({ method: "POST" })
  .validator(pullSchema.extend({ reviewer: name, add: z.boolean() }))
  .handler(async ({ data }): Promise<ReviewRequestResult> => {
    await requireSession();
    const params = { path: { owner: data.owner, repo: data.repo, index: data.number } };
    const body = { reviewers: [data.reviewer] };
    return refusable(
      () =>
        data.add
          ? forgejo().POST("/repos/{owner}/{repo}/pulls/{index}/requested_reviewers", { params, body })
          : forgejo().DELETE("/repos/{owner}/{repo}/pulls/{index}/requested_reviewers", { params, body }),
      reviewRequestFailure,
    );
  });

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  CommitSummary,
  Page,
  Pull,
  PullFiles,
  PullList,
  PullPage,
  Review,
  ReviewThread,
} from "../../lib/types.ts";
import { loadDiff } from "../diff.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { toCommitSummary } from "../forgejo/map.ts";
import { countIssues, ISSUE_LIMIT, milestoneFilter, toIssueQuery } from "../issue-list.ts";
import { loadIssuePage } from "../issue-page.ts";
import { renderMarkdown } from "../markdown.ts";
import { mergeStyles } from "../merge.ts";
import { loadPullDetails, loadPulls, loadRequiredApprovals, loadViewer } from "../pull-list.ts";
import { toChecks, toPullParts, toPullSummary, toReview, toThreads } from "../pulls.ts";
import { issueListSchema } from "./issues.ts";
import { unwrap, unwrapPage } from "./shared.ts";

/** Pull Requests: Unterhaltung mit Reviews und Prüfungen, Dateien, Commits */

const name = z.string().min(1).max(100);
const pullSchema = z.object({ owner: name, repo: name, number: z.number().int().min(1) });

/** Zeilenkommentare der letzten so vielen Reviews; je Review ein Aufruf an Forgejo */
const REVIEW_LIMIT = 50;

type Path = { owner: string; repo: string; index: number };

async function renderAll<T extends { body: string; bodyHtml: string }>(items: T[], owner: string, repo: string) {
  return Promise.all(
    items.map(async (item) => {
      const html = item.body ? await renderMarkdown(item.body, { owner, repo }) : null;
      return { ...item, bodyHtml: html?.ok ? html.data : "" };
    }),
  );
}

/** Reviews mit gerendertem Text und ihre Zeilenkommentare als Fäden */
async function loadReviews(path: Path): Promise<{ reviews: Review[]; threads: ReviewThread[] }> {
  const list = unwrap(
    await call(() =>
      // Ohne `page` liefert Forgejo alle Reviews, `limit` allein wirkt nicht (FindReviews in models/issues/review_list.go)
      forgejo().GET("/repos/{owner}/{repo}/pulls/{index}/reviews", { params: { path } }),
    ),
  );
  const withComments = list
    .filter((review) => (review.comments_count ?? 0) > 0 && review.state !== "PENDING")
    .slice(-REVIEW_LIMIT);
  const comments = await Promise.all(
    withComments.map(async (review) => {
      const result = await call(() =>
        forgejo().GET("/repos/{owner}/{repo}/pulls/{index}/reviews/{id}/comments", {
          params: { path: { ...path, id: review.id ?? 0 } },
        }),
      );
      return result.ok ? result.data : [];
    }),
  );
  const threads = await Promise.all(
    toThreads(comments.flat()).map(async (thread) => ({
      ...thread,
      comments: await renderAll(thread.comments, path.owner, path.repo),
    })),
  );
  // Der Text eines Reviews steht mit dem Eintrag in der Timeline
  const reviews = list.map(toReview).filter((review): review is Review => review !== null);
  return { reviews, threads };
}

/**
 * Pull Requests eines Repos mit Prüfungen, Konflikt, Entwurf, Review-Stand und Größe je Zeile. Status und Reviews
 * kommen nur für offene Pull Requests, je Zeile zwei Abfragen parallel, höchstens ISSUE_LIMIT Zeilen, dazu je
 * Ziel-Branch die Pflicht-Zustimmungen; nichts wird gespeichert. Die Zahlen für die Umschalter zählt die Issue-Liste mit denselben Filtern.
 */
export const listPulls = createServerFn({ method: "GET" })
  .validator(issueListSchema.omit({ type: true }))
  .handler(async ({ data }): Promise<PullList> => {
    const path = { owner: data.owner, repo: data.repo };
    const milestones = await milestoneFilter(path, data.milestone);
    if (milestones === null)
      return { items: [], total: 0, page: data.page, limit: ISSUE_LIMIT, counts: { open: 0, closed: 0 } };
    const query = toIssueQuery({ ...data, type: "pulls" }, milestones);
    const [{ pulls, total }, counts] = await Promise.all([
      loadPulls(path, query, { state: data.state, page: data.page, limit: ISSUE_LIMIT }),
      countIssues(path, query),
    ]);
    const [details, viewer, required] = await Promise.all([
      Promise.all(pulls.map((pull) => (pull.state === "open" ? loadPullDetails(path, pull) : null))),
      loadViewer(pulls),
      loadRequiredApprovals(path, pulls),
    ]);
    const items = pulls.map((pull, index) => {
      const loaded = details[index];
      const requiredApprovals = required.get(pull.base?.ref ?? "") ?? 1;
      return toPullSummary(path, pull, loaded ? { ...loaded, requiredApprovals } : null, viewer);
    });
    return { items, total, page: data.page, limit: ISSUE_LIMIT, counts };
  });

/** Ein Pull Request mit Timeline, Reviews, Fäden, Prüfungen und dem, was der Merge braucht */
export const getPullPage = createServerFn({ method: "GET" })
  .validator(pullSchema)
  .handler(async ({ data }): Promise<PullPage> => {
    const path = { owner: data.owner, repo: data.repo, index: data.number };
    const [pullResult, base, review] = await Promise.all([
      call(() => forgejo().GET("/repos/{owner}/{repo}/pulls/{index}", { params: { path } })),
      loadIssuePage(data.owner, data.repo, data.number),
      loadReviews(path),
    ]);
    const pull = unwrap(pullResult);
    const issue: Pull = { ...base.page.issue, ...toPullParts(pull) };
    const status = issue.head.sha
      ? await call(() =>
          forgejo().GET("/repos/{owner}/{repo}/commits/{ref}/status", {
            params: { path: { owner: data.owner, repo: data.repo, ref: issue.head.sha }, query: { limit: 100 } },
          }),
        )
      : null;
    const { styles, preferred } = mergeStyles(base.repo);
    return {
      ...base.page,
      issue,
      ...review,
      checks: toChecks(status?.ok ? status.data : null),
      canMerge: base.page.canTriage && issue.state === "open" && !issue.merged && styles.length > 0,
      mergeStyles: styles,
      defaultMergeStyle: preferred,
      deleteBranchAfterMerge: base.repo.default_delete_branch_after_merge ?? false,
    };
  });

/** Der Diff eines Pull Requests zwischen Merge-Basis und Kopf */
export const getPullFiles = createServerFn({ method: "GET" })
  .validator(pullSchema)
  .handler(async ({ data }): Promise<PullFiles> => {
    const path = { owner: data.owner, repo: data.repo, index: data.number };
    const pull = unwrap(await call(() => forgejo().GET("/repos/{owner}/{repo}/pulls/{index}", { params: { path } })));
    const diff = await loadDiff(
      `/repos/${encodeURIComponent(data.owner)}/${encodeURIComponent(data.repo)}/pulls/${data.number}.diff`,
    );
    return { headSha: pull.head?.sha ?? "", files: diff.files, truncated: diff.truncated };
  });

export const PULL_COMMITS_PER_PAGE = 50;

/** Commits eines Pull Requests, älteste zuerst wie in Forgejo */
export const getPullCommits = createServerFn({ method: "GET" })
  .validator(pullSchema.extend({ page: z.number().int().min(1).max(10_000).default(1) }))
  .handler(async ({ data }): Promise<Page<CommitSummary>> => {
    const result = await call(() =>
      forgejo().GET("/repos/{owner}/{repo}/pulls/{index}/commits", {
        params: {
          path: { owner: data.owner, repo: data.repo, index: data.number },
          query: { page: data.page, limit: PULL_COMMITS_PER_PAGE, files: false, verification: false },
        },
      }),
    );
    const { data: commits, total } = unwrapPage(result);
    return { items: commits.map(toCommitSummary), total, page: data.page, limit: PULL_COMMITS_PER_PAGE };
  });

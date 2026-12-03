import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { CommitDetail, CommitSummary, Page } from "../../lib/types.ts";
import { loadDiff } from "../diff.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { toCommitSummary } from "../forgejo/map.ts";
import { resolveSplat } from "../refs.ts";
import { unwrap, unwrapPage } from "./shared.ts";

/** Commit-Listen und einzelne Commits mit Diff */

export const COMMITS_PER_PAGE = 50;

export const getCommits = createServerFn({ method: "GET" })
  .validator(
    z.object({
      owner: z.string().min(1),
      repo: z.string().min(1),
      splat: z.string().max(4096),
      page: z.number().int().min(1).default(1),
    }),
  )
  .handler(async ({ data }) => {
    const resolved = unwrap(await resolveSplat(data.owner, data.repo, data.splat));
    const result = await call(() =>
      forgejo().GET("/repos/{owner}/{repo}/commits", {
        params: {
          path: { owner: data.owner, repo: data.repo },
          query: {
            sha: resolved.ref,
            path: resolved.path || undefined,
            page: data.page,
            limit: COMMITS_PER_PAGE,
            stat: false,
            verification: false,
            files: false,
          },
        },
      }),
    );
    const { data: commits, total } = unwrapPage(result);
    const { path, ...ref } = resolved;
    const page: Page<CommitSummary> = {
      items: commits.map(toCommitSummary),
      total,
      page: data.page,
      limit: COMMITS_PER_PAGE,
    };
    return { ref, path, page };
  });

/** Die letzten Commits eines Refs für die Seitenleiste der Repo-Übersicht */
export const getLatestCommits = createServerFn({ method: "GET" })
  .validator(z.object({ owner: z.string().min(1), repo: z.string().min(1), ref: z.string().min(1) }))
  .handler(async ({ data }) => {
    const result = await call(() =>
      forgejo().GET("/repos/{owner}/{repo}/commits", {
        params: {
          path: { owner: data.owner, repo: data.repo },
          query: { sha: data.ref, limit: 5, stat: false, verification: false, files: false },
        },
      }),
    );
    const { data: commits, total } = unwrapPage(result);
    return { items: commits.map(toCommitSummary), total };
  });

export const getCommit = createServerFn({ method: "GET" })
  .validator(
    z.object({ owner: z.string().min(1), repo: z.string().min(1), sha: z.string().regex(/^[0-9a-f]{4,64}$/i) }),
  )
  .handler(async ({ data }): Promise<CommitDetail> => {
    const path = { owner: data.owner, repo: data.repo, sha: data.sha };
    const commit = unwrap(
      await call(() =>
        forgejo().GET("/repos/{owner}/{repo}/git/commits/{sha}", {
          params: { path, query: { stat: false, files: false, verification: false } },
        }),
      ),
    );
    const diff = await loadDiff(
      `/repos/${encodeURIComponent(data.owner)}/${encodeURIComponent(data.repo)}/git/commits/${data.sha}.diff`,
    );
    return {
      ...toCommitSummary(commit),
      parents: (commit.parents ?? []).map((parent) => parent.sha ?? ""),
      committerName: commit.commit?.committer?.name ?? "",
      ...diff,
    };
  });

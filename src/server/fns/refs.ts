import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { looksLikeSha, type RefKind, refCandidates } from "../../lib/paths.ts";
import type { RefInfo } from "../../lib/types.ts";
import { call, forgejo } from "../forgejo/client.ts";
import type { Result } from "../forgejo/errors.ts";
import { unwrap } from "./shared.ts";

/**
 * Löst den Splat einer URL in Ref und Pfad auf (src/lib/paths.ts, refCandidates): für jede Aufteilung, kürzester Ref
 * zuerst, fragt Forgejo nach Branch, Tag und zuletzt Commit. Die erste, die es gibt, gilt.
 */

const repoPath = (owner: string, repo: string) => ({ owner, repo });

async function branch(owner: string, repo: string, name: string): Promise<Result<RefInfo>> {
  const result = await call(() =>
    forgejo().GET("/repos/{owner}/{repo}/branches/{branch}", {
      params: { path: { ...repoPath(owner, repo), branch: name } },
    }),
  );
  return result.ok ? { ok: true, data: { ref: name, kind: "branch", commit: result.data.commit?.id ?? "" } } : result;
}

async function tag(owner: string, repo: string, name: string): Promise<Result<RefInfo>> {
  const result = await call(() =>
    forgejo().GET("/repos/{owner}/{repo}/tags/{tag}", { params: { path: { ...repoPath(owner, repo), tag: name } } }),
  );
  return result.ok ? { ok: true, data: { ref: name, kind: "tag", commit: result.data.commit?.sha ?? "" } } : result;
}

async function commit(owner: string, repo: string, sha: string): Promise<Result<RefInfo>> {
  const result = await call(() =>
    forgejo().GET("/repos/{owner}/{repo}/git/commits/{sha}", {
      params: { path: { ...repoPath(owner, repo), sha }, query: { stat: false, files: false, verification: false } },
    }),
  );
  return result.ok ? { ok: true, data: { ref: sha, kind: "commit", commit: result.data.sha ?? sha } } : result;
}

/** Sucht einen Ref; „unavailable“ bricht ab, „nicht gefunden“ probiert die nächste Art */
async function findRef(owner: string, repo: string, name: string): Promise<Result<RefInfo>> {
  const lookups: ((o: string, r: string, n: string) => Promise<Result<RefInfo>>)[] = [branch, tag];
  if (looksLikeSha(name)) lookups.push(commit);
  for (const lookup of lookups) {
    const result = await lookup(owner, repo, name);
    if (result.ok || result.error !== "not_found") return result;
  }
  return { ok: false, error: "not_found" };
}

export async function resolveSplat(
  owner: string,
  repo: string,
  splat: string,
): Promise<Result<RefInfo & { path: string }>> {
  for (const candidate of refCandidates(splat)) {
    const result = await findRef(owner, repo, candidate.ref);
    if (result.ok) return { ok: true, data: { ...result.data, path: candidate.path } };
    if (result.error !== "not_found") return result;
  }
  return { ok: false, error: "not_found" };
}

export const splatSchema = z.object({
  owner: z.string().min(1).max(100),
  repo: z.string().min(1).max(100),
  splat: z.string().max(4096),
});

export const resolveRef = createServerFn({ method: "GET" })
  .validator(splatSchema)
  .handler(async ({ data }) => unwrap(await resolveSplat(data.owner, data.repo, data.splat)));

export type RefList = { branches: string[]; tags: string[]; more: boolean };

const LIST_LIMIT = 100;

/** Branches und Tags für die Auswahl; mehr als LIST_LIMIT je Art zeigt die Auswahl als Hinweis an */
export const listRefs = createServerFn({ method: "GET" })
  .validator(z.object({ owner: z.string().min(1), repo: z.string().min(1) }))
  .handler(async ({ data }): Promise<RefList> => {
    const path = repoPath(data.owner, data.repo);
    const [branches, tags] = await Promise.all([
      call(() => forgejo().GET("/repos/{owner}/{repo}/branches", { params: { path, query: { limit: LIST_LIMIT } } })),
      call(() => forgejo().GET("/repos/{owner}/{repo}/tags", { params: { path, query: { limit: LIST_LIMIT } } })),
    ]);
    const branchList = unwrap(branches);
    const tagList = unwrap(tags);
    const more =
      (branches.ok && (branches.total ?? 0) > branchList.length) || (tags.ok && (tags.total ?? 0) > tagList.length);
    return {
      branches: branchList.map((b) => b.name ?? "").filter(Boolean),
      tags: tagList.map((t) => t.name ?? "").filter(Boolean),
      more,
    };
  });

export type { RefKind };

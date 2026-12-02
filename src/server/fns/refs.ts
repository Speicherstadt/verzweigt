import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { RefKind } from "../../lib/paths.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { repoPath, resolveSplat } from "../refs.ts";
import { unwrap } from "./shared.ts";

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

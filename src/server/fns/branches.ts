import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { BranchList, BranchResult } from "../../lib/branch-types.ts";
import { currentSession } from "../auth/session.ts";
import { branchFailure, refusable, toBranchRow } from "../branches.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { findRef } from "../refs.ts";
import { unwrap, unwrapPage } from "./shared.ts";

/**
 * Branches eines Repos: Liste, anlegen und löschen (routers/api/v1/repo/branch.go). Schreiben im Namen der
 * angemeldeten Person; Schreibrecht, Standard-Branch und Branch-Schutz prüft Forgejo.
 */

const name = z.string().min(1).max(100);
const repoSchema = z.object({ owner: name, repo: name });
/** Forgejo begrenzt Namen auf 100 Zeichen (CreateBranchRepoOption in modules/structs/repo.go), die Regeln prüft es selbst */
const branchName = z.string().trim().min(1).max(100);

export const BRANCHES_PER_PAGE = 50;

async function requireSession() {
  if (!(await currentSession())) unwrap({ ok: false, error: "forbidden" });
}

/** Eine Seite der Branches mit ihrem letzten Commit, wie Forgejo sie sortiert */
export const listBranches = createServerFn({ method: "GET" })
  .validator(repoSchema.extend({ page: z.number().int().min(1).max(10_000).default(1) }))
  .handler(async ({ data }): Promise<BranchList> => {
    const path = { owner: data.owner, repo: data.repo };
    const [repo, branches] = await Promise.all([
      call(() => forgejo().GET("/repos/{owner}/{repo}", { params: { path } })),
      call(() =>
        forgejo().GET("/repos/{owner}/{repo}/branches", {
          params: { path, query: { page: data.page, limit: BRANCHES_PER_PAGE } },
        }),
      ),
    ]);
    const defaultBranch = unwrap(repo).default_branch ?? "";
    const { data: list, total } = unwrapPage(branches);
    return {
      items: list.map((branch) => toBranchRow(branch, defaultBranch)),
      total,
      page: data.page,
      limit: BRANCHES_PER_PAGE,
    };
  });

/**
 * Legt einen Branch an einem Branch, Tag oder Commit an. Den Ausgangspunkt löst Verzweigt vorher selbst auf:
 * Forgejo antwortet auf einen unbekannten `old_ref_name` mit 500 (GetCommit in CreateBranch), nicht mit 404.
 */
export const createBranch = createServerFn({ method: "POST" })
  .validator(repoSchema.extend({ name: branchName, from: z.string().trim().min(1).max(255) }))
  .handler(async ({ data }): Promise<BranchResult> => {
    await requireSession();
    const from = await findRef(data.owner, data.repo, data.from);
    if (!from.ok) {
      if (from.error === "not_found") return { ok: false, reason: "ref_not_found" };
      unwrap(from);
    }
    const commit = from.ok ? from.data.commit : "";
    return refusable(
      () =>
        forgejo().POST("/repos/{owner}/{repo}/branches", {
          params: { path: { owner: data.owner, repo: data.repo } },
          body: { new_branch_name: data.name, old_ref_name: commit },
        }),
      branchFailure,
    );
  });

/** Löscht einen Branch; den Standard-Branch und geschützte Branches lehnt Forgejo mit 403 ab (DeleteBranch) */
export const deleteBranch = createServerFn({ method: "POST" })
  .validator(repoSchema.extend({ name: branchName }))
  .handler(async ({ data }): Promise<BranchResult> => {
    await requireSession();
    return refusable(
      () =>
        forgejo().DELETE("/repos/{owner}/{repo}/branches/{branch}", {
          params: { path: { owner: data.owner, repo: data.repo, branch: data.name } },
        }),
      branchFailure,
    );
  });

import { type CompareInfo, compareSplat, netFiles } from "../lib/compare.ts";
import { unwrap } from "./fns/shared.ts";
import { call, forgejo } from "./forgejo/client.ts";
import { toCommitSummary } from "./forgejo/map.ts";

/** So viele Commits zeigt der Vergleich höchstens; die Zahl aller nennt er trotzdem */
export const MAX_COMPARE_COMMITS = 250;

/**
 * Commits und Dateien zwischen Basis und Kopf (GET …/compare/{basehead}, CompareDiff in
 * routers/api/v1/repo/compare.go). Die API liefert keinen Patch und keinen Merge-Base; den zusammengefassten Diff
 * gibt es in Forgejo 17 nur im Web-UI, das ausschließlich die Sitzung im Browser annimmt (`/compare/*` unter
 * buildAuthGroup in routers/web/web.go). Unbekannte Refs ergeben null.
 */
export async function loadCompare(
  owner: string,
  repo: string,
  base: string,
  head: string,
): Promise<CompareInfo | null> {
  const result = await call(() =>
    forgejo().GET("/repos/{owner}/{repo}/compare/{basehead}", {
      params: {
        path: { owner, repo, basehead: compareSplat(base, head) },
        query: { verification: false, files: true },
      },
    }),
  );
  if (!result.ok && result.error === "not_found") return null;
  const compare = unwrap(result);
  const commits = compare.commits ?? [];
  return {
    base,
    head,
    commits: commits.slice(0, MAX_COMPARE_COMMITS).map(toCommitSummary),
    totalCommits: compare.total_commits ?? commits.length,
    files: netFiles(
      commits.map((commit) => ({
        files: (commit.files ?? []).map((file) => ({ filename: file.filename ?? "", status: file.status ?? "" })),
      })),
    ),
  };
}

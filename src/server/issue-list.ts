import { unwrap, unwrapPage } from "./fns/shared.ts";
import { call, forgejo } from "./forgejo/client.ts";

/** Filter der Listen von Issues und Pull Requests eines Repos, wie sie GET /repos/{owner}/{repo}/issues versteht */

export const ISSUE_LIMIT = 25;

type RepoPath = { owner: string; repo: string };

export type IssueQuery = {
  type: "issues" | "pulls";
  q: string | undefined;
  labels: string | undefined;
  milestones: string | undefined;
};

/**
 * Wert für `milestones`: Forgejo trennt ihn an Kommas, sucht zuerst nach dem Namen, dann nach der ID
 * (routers/api/v1/repo/issue.go) und übergeht unbekannte. Ein Titel mit Komma geht deshalb als ID; einen
 * unbekannten meldet null, damit die Liste leer bleibt statt ungefiltert.
 */
export async function milestoneFilter(path: RepoPath, title: string): Promise<string | null | undefined> {
  if (!title) return undefined;
  // Die Spezifikation nennt `id` eine Zahl; Forgejo nimmt auch den Namen (getMilestoneByIDOrName in milestone.go)
  const id = title as unknown as number;
  const result = await call(() =>
    forgejo().GET("/repos/{owner}/{repo}/milestones/{id}", { params: { path: { ...path, id } } }),
  );
  if (!result.ok) return result.error === "not_found" ? null : unwrap(result);
  // Ein rein numerischer Titel kann die ID eines anderen Meilensteins treffen (getMilestoneByIDOrName)
  if (result.data.title !== title) return title;
  return title.includes(",") ? String(result.data.id) : title;
}

/** Die Filter als Parameter der Issue-Liste; leere fallen weg */
export const toIssueQuery = (
  data: { type: "issues" | "pulls"; q: string; labels: string[] },
  milestones: string | undefined,
): IssueQuery => ({
  type: data.type,
  q: data.q || undefined,
  labels: data.labels.join(",") || undefined,
  milestones,
});

/** Eine Seite der Issue-Liste mit diesen Filtern */
export const fetchIssues = (
  path: RepoPath,
  query: IssueQuery,
  options: { state: "open" | "closed"; page: number; limit: number },
) => call(() => forgejo().GET("/repos/{owner}/{repo}/issues", { params: { path, query: { ...query, ...options } } }));

/** Zahl offener und geschlossener Treffer für die Umschalter */
export async function countIssues(path: RepoPath, query: IssueQuery): Promise<{ open: number; closed: number }> {
  const count = (state: "open" | "closed") => fetchIssues(path, query, { state, page: 1, limit: 1 });
  const [open, closed] = await Promise.all([count("open"), count("closed")]);
  return { open: unwrapPage(open).total, closed: unwrapPage(closed).total };
}

import type { ManagedLabel } from "../lib/labels.ts";
import { call, forgejo } from "./forgejo/client.ts";
import { loadRepoAndOrgLabels } from "./label-list.ts";

/** Was es in den Listen eines Repos zu filtern gibt */

export type FilterMilestone = { title: string; state: "open" | "closed" };
export type IssueFilterOptions = {
  labels: Pick<ManagedLabel, "id" | "name" | "color" | "description">[];
  milestones: FilterMilestone[];
};

/** Höchstens so viele gibt Forgejo je Seite heraus; ältere Meilensteine stehen auf ihrer eigenen Seite */
const PAGE = 50;

async function loadMilestones(owner: string, repo: string, state: "open" | "closed"): Promise<FilterMilestone[]> {
  const result = await call(() =>
    forgejo().GET("/repos/{owner}/{repo}/milestones", {
      params: { path: { owner, repo }, query: { state, page: 1, limit: PAGE } },
    }),
  );
  return result.ok ? result.data.map((milestone) => ({ title: milestone.title ?? "", state })) : [];
}

/** Labels des Repos und seiner Organisation, auch archivierte (alte Issues tragen sie), Meilensteine mit den offenen zuerst */
export async function loadIssueFilters(owner: string, repo: string): Promise<IssueFilterOptions> {
  const [labels, open, closed] = await Promise.all([
    loadRepoAndOrgLabels(owner, repo),
    loadMilestones(owner, repo, "open"),
    loadMilestones(owner, repo, "closed"),
  ]);
  // Gleiche Namen an Repo und Organisation filtern dasselbe
  const byName = new Map(labels.toReversed().map((label) => [label.name, label]));
  return {
    labels: labels
      .filter((label) => byName.get(label.name) === label)
      .map(({ id, name, color, description }) => ({ id, name, color, description })),
    milestones: [...open, ...closed],
  };
}

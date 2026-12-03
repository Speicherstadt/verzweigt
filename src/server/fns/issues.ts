import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { IssuePage, IssueSummary, Milestone, Page, TimelineItem } from "../../lib/types.ts";
import { currentSession } from "../auth/session.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { toIssue, toIssueSummary, toLabel, toMilestone, toTimeline } from "../issues.ts";
import { renderMarkdown } from "../markdown.ts";
import { unwrap, unwrapPage } from "./shared.ts";

const ISSUE_LIMIT = 25;
const name = z.string().min(1).max(100);
const repoSchema = z.object({ owner: name, repo: name });

export const ISSUE_STATES = ["open", "closed"] as const;

export const issueListSchema = repoSchema.extend({
  state: z.enum(ISSUE_STATES).default("open"),
  q: z.string().max(200).default(""),
  // Forgejo trennt `labels` an Kommas und sucht nur nach Namen (routers/api/v1/repo/issue.go)
  labels: z
    .array(
      z
        .string()
        .max(100)
        .refine((label) => !label.includes(",")),
    )
    .max(20)
    .default([]),
  milestone: z.string().max(200).default(""),
  page: z.number().int().min(1).max(10_000).default(1),
});

export type IssueList = Page<IssueSummary> & { counts: { open: number; closed: number } };

type RepoPath = { owner: string; repo: string };

/**
 * Wert für `milestones`: Forgejo trennt ihn an Kommas, sucht zuerst nach dem Namen, dann nach der ID
 * (routers/api/v1/repo/issue.go) und übergeht unbekannte. Ein Titel mit Komma geht deshalb als ID; einen
 * unbekannten meldet null, damit die Liste leer bleibt statt ungefiltert.
 */
async function milestoneFilter(path: RepoPath, title: string): Promise<string | null | undefined> {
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

/** Issues eines Repos ohne Pull Requests, mit der Zahl offener und geschlossener für die Umschalter */
export const listIssues = createServerFn({ method: "GET" })
  .validator(issueListSchema)
  .handler(async ({ data }): Promise<IssueList> => {
    const path = { owner: data.owner, repo: data.repo };
    const milestones = await milestoneFilter(path, data.milestone);
    if (milestones === null)
      return { items: [], total: 0, page: data.page, limit: ISSUE_LIMIT, counts: { open: 0, closed: 0 } };
    const filters = {
      type: "issues" as const,
      q: data.q || undefined,
      labels: data.labels.join(",") || undefined,
      milestones,
    };
    const count = (state: "open" | "closed") =>
      call(() =>
        forgejo().GET("/repos/{owner}/{repo}/issues", { params: { path, query: { ...filters, state, limit: 1 } } }),
      );
    const [list, open, closed] = await Promise.all([
      call(() =>
        forgejo().GET("/repos/{owner}/{repo}/issues", {
          params: { path, query: { ...filters, state: data.state, page: data.page, limit: ISSUE_LIMIT } },
        }),
      ),
      count("open"),
      count("closed"),
    ]);
    const { data: issues, total } = unwrapPage(list);
    return {
      items: issues.map(toIssueSummary),
      total,
      page: data.page,
      limit: ISSUE_LIMIT,
      counts: { open: unwrapPage(open).total, closed: unwrapPage(closed).total },
    };
  });

/** Höchstens so viele Einträge der Timeline; längere Issues zeigen den Rest in Forgejo */
const TIMELINE_LIMIT = 200;

async function renderItems(items: TimelineItem[], owner: string, repo: string): Promise<TimelineItem[]> {
  return Promise.all(
    items.map(async (item) => {
      if (item.kind !== "comment" || !item.body) return item;
      const html = await renderMarkdown(item.body, { owner, repo });
      return { ...item, bodyHtml: html.ok ? html.data : "" };
    }),
  );
}

/** Ein Issue mit Timeline, gerendertem Text und dem, was die Seitenleiste zum Bearbeiten braucht */
export const getIssuePage = createServerFn({ method: "GET" })
  .validator(repoSchema.extend({ number: z.number().int().min(1) }))
  .handler(async ({ data }): Promise<IssuePage> => {
    const path = { owner: data.owner, repo: data.repo };
    const issuePath = { ...path, index: data.number };
    const [issueResult, timelineResult, repoResult, session] = await Promise.all([
      call(() => forgejo().GET("/repos/{owner}/{repo}/issues/{index}", { params: { path: issuePath } })),
      call(() =>
        forgejo().GET("/repos/{owner}/{repo}/issues/{index}/timeline", {
          params: { path: issuePath, query: { limit: TIMELINE_LIMIT } },
        }),
      ),
      call(() => forgejo().GET("/repos/{owner}/{repo}", { params: { path } })),
      currentSession(),
    ]);
    const apiIssue = unwrap(issueResult);
    const apiRepo = unwrap(repoResult);
    // Archivierte Repos sind schreibgeschützt (mustNotBeArchived in routers/api/v1/api.go), auch mit push-Recht
    const archived = apiRepo.archived ?? false;
    const canTriage = (apiRepo.permissions?.push ?? false) && !archived;
    const [labels, milestones, body, timeline] = await Promise.all([
      canTriage
        ? call(() => forgejo().GET("/repos/{owner}/{repo}/labels", { params: { path, query: { limit: 100 } } }))
        : Promise.resolve(null),
      canTriage
        ? call(() =>
            forgejo().GET("/repos/{owner}/{repo}/milestones", {
              params: { path, query: { state: "open", limit: 100 } },
            }),
          )
        : Promise.resolve(null),
      apiIssue.body ? renderMarkdown(apiIssue.body, path) : Promise.resolve(null),
      renderItems(toTimeline(unwrap(timelineResult)), data.owner, data.repo),
    ]);
    const issue = { ...toIssue(apiIssue), bodyHtml: body?.ok ? body.data : "" };
    return {
      issue,
      timeline,
      labels: labels?.ok ? labels.data.map(toLabel) : [],
      milestones: milestones?.ok ? milestones.data.map(toMilestone) : [],
      archived,
      canTriage,
      canComment: session !== null && !archived && (!issue.locked || canTriage),
    };
  });

export const milestoneListSchema = repoSchema.extend({
  state: z.enum(ISSUE_STATES).default("open"),
  page: z.number().int().min(1).max(10_000).default(1),
});

/** Meilensteine eines Repos mit Fortschritt */
export const listMilestones = createServerFn({ method: "GET" })
  .validator(milestoneListSchema)
  .handler(async ({ data }): Promise<Page<Milestone>> => {
    const result = await call(() =>
      forgejo().GET("/repos/{owner}/{repo}/milestones", {
        params: {
          path: { owner: data.owner, repo: data.repo },
          query: { state: data.state, page: data.page, limit: ISSUE_LIMIT },
        },
      }),
    );
    const { data: items, total } = unwrapPage(result);
    return { items: items.map(toMilestone), total, page: data.page, limit: ISSUE_LIMIT };
  });

export const MY_ISSUE_FILTERS = ["created", "assigned", "mentioned"] as const;

export const myIssuesSchema = z.object({
  filter: z.enum(MY_ISSUE_FILTERS).default("created"),
  state: z.enum(ISSUE_STATES).default("open"),
  q: z.string().max(200).default(""),
  page: z.number().int().min(1).max(10_000).default(1),
});

/** Issues der angemeldeten Person über alle Repos: eröffnet, zugewiesen oder erwähnt */
export const listMyIssues = createServerFn({ method: "GET" })
  .validator(myIssuesSchema)
  .handler(async ({ data }): Promise<Page<IssueSummary>> => {
    if (!(await currentSession())) unwrap({ ok: false, error: "forbidden" });
    const result = await call(() =>
      forgejo().GET("/repos/issues/search", {
        params: {
          query: {
            type: "issues",
            state: data.state,
            q: data.q || undefined,
            [data.filter]: true,
            page: data.page,
            limit: ISSUE_LIMIT,
          },
        },
      }),
    );
    const { data: items, total } = unwrapPage(result);
    return { items: items.map(toIssueSummary), total, page: data.page, limit: ISSUE_LIMIT };
  });

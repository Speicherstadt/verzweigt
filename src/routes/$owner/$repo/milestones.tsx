import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import { CalendarClock, Milestone as MilestoneIcon } from "lucide-react";
import { z } from "zod";
import { EmptyState } from "~/components/EmptyState.tsx";
import { OpenInForgejo } from "~/components/OpenInForgejo.tsx";
import { Pagination } from "~/components/Pagination.tsx";
import { RelativeTime } from "~/components/RelativeTime.tsx";
import { cn } from "~/lib/cn.ts";
import { pageTitle } from "~/lib/title.ts";
import type { Milestone } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { milestonesQuery } from "~/queries/index.ts";

const searchSchema = z.object({
  state: z.enum(["open", "closed"]).default("open").catch("open"),
  page: z.number().int().min(1).default(1).catch(1),
});

export const Route = createFileRoute("/$owner/$repo/milestones")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ state: "open", page: 1 })] },
  loaderDeps: ({ search }) => search,
  loader: ({ context, params, deps }) => context.queryClient.ensureQueryData(milestonesQuery({ ...params, ...deps })),
  head: ({ params }) => pageTitle(m.milestones_title(), `${params.owner}/${params.repo}`),
  component: MilestonesPage,
});

function MilestonesPage() {
  const params = Route.useParams();
  const search = Route.useSearch();
  const { data } = useSuspenseQuery(milestonesQuery({ ...params, ...search }));
  const stateLink = (state: "open" | "closed") => (
    <Link
      to="/$owner/$repo/milestones"
      params={params}
      search={{ state, page: 1 }}
      aria-current={search.state === state ? "page" : undefined}
      className={cn(
        "rounded-md px-2 py-1",
        search.state === state ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {state === "open" ? m.issues_open() : m.issues_closed()}
    </Link>
  );
  return (
    <div className="flex flex-col gap-5 px-6 pt-6 pb-12 md:px-9">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{m.milestones_title()}</h2>
        <OpenInForgejo page={{ kind: "milestones", ...params }} className="ml-auto" />
      </div>
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <nav aria-label={m.milestones_title()} className="flex gap-2 border-b border-border px-3 py-2.5">
          {stateLink("open")}
          {stateLink("closed")}
        </nav>
        {data.items.length === 0 ? (
          <EmptyState icon={<MilestoneIcon aria-hidden="true" />} title={m.milestones_empty()} />
        ) : (
          <ul className="divide-y divide-border-subtle">
            {data.items.map((milestone) => (
              <MilestoneRow key={milestone.id} owner={params.owner} repo={params.repo} milestone={milestone} />
            ))}
          </ul>
        )}
      </section>
      <Pagination
        page={data.page}
        total={data.total}
        limit={data.limit}
        link={(page) => ({ to: "/$owner/$repo/milestones", params, search: { ...search, page } })}
      />
    </div>
  );
}

function MilestoneRow({ owner, repo, milestone }: { owner: string; repo: string; milestone: Milestone }) {
  const total = milestone.openIssues + milestone.closedIssues;
  const percent = total ? Math.round((milestone.closedIssues / total) * 100) : 0;
  return (
    <li className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          to="/$owner/$repo/issues"
          params={{ owner, repo }}
          search={{ milestone: milestone.title, state: "open", q: "", label: "", page: 1 }}
          className="truncate font-medium hover:underline"
        >
          {milestone.title}
        </Link>
        {milestone.description ? <p className="line-clamp-2 text-muted-foreground">{milestone.description}</p> : null}
        <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
          {milestone.state === "closed" && milestone.closedAt ? (
            <span>
              {m.milestone_closed()} <RelativeTime iso={milestone.closedAt} />
            </span>
          ) : milestone.dueOn ? (
            <span className="flex items-center gap-1">
              <CalendarClock aria-hidden="true" className="size-3.5" />
              {m.milestone_due()} <RelativeTime iso={milestone.dueOn} />
            </span>
          ) : null}
          <span>{m.milestone_counts({ open: milestone.openIssues, closed: milestone.closedIssues })}</span>
        </p>
      </div>
      <div className="flex items-center gap-2 sm:w-56">
        <div
          role="progressbar"
          aria-label={m.milestone_progress({ title: milestone.title })}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-added-foreground" style={{ width: `${percent}%` }} />
        </div>
        <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{percent}%</span>
      </div>
    </li>
  );
}

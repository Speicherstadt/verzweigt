import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, stripSearchParams, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { IssuesBrowser } from "~/components/IssuesBrowser.tsx";
import { OpenInForgejo } from "~/components/OpenInForgejo.tsx";
import { cn } from "~/lib/cn.ts";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { myIssuesQuery, viewerQuery } from "~/queries/index.ts";
import { MY_ISSUE_FILTERS } from "~/server/fns/issues.ts";

const searchSchema = z.object({
  filter: z.enum(MY_ISSUE_FILTERS).default("created").catch("created"),
  state: z.enum(["open", "closed"]).default("open").catch("open"),
  q: z.string().default("").catch(""),
  page: z.number().int().min(1).default(1).catch(1),
});

const DEFAULTS = { filter: "created" as const, state: "open" as const, q: "", page: 1 };

const FILTER_LABELS = {
  created: () => m.my_issues_created(),
  assigned: () => m.my_issues_assigned(),
  mentioned: () => m.my_issues_mentioned(),
};

/** Issues aller Repos, die die angemeldete Person eröffnet hat, die ihr zugewiesen sind oder sie erwähnen */
export const Route = createFileRoute("/issues")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(DEFAULTS)] },
  beforeLoad: async ({ context, location }) => {
    const viewer = await context.queryClient.ensureQueryData(viewerQuery());
    if (!viewer)
      throw redirect({ href: `/auth/login?redirect=${encodeURIComponent(location.href)}`, reloadDocument: true });
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(myIssuesQuery(deps)),
  head: () => pageTitle(m.nav_issues()),
  component: MyIssuesPage,
});

function MyIssuesPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data } = useSuspenseQuery(myIssuesQuery(search));
  const go = (next: Partial<typeof search>) => navigate({ search: { ...search, ...next } });
  return (
    <div className="flex flex-col gap-5 px-6 pt-6 pb-12 md:px-9">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold">{m.nav_issues()}</h1>
        <OpenInForgejo page={{ kind: "my-issues" }} className="ml-auto" />
      </div>
      <nav aria-label={m.nav_issues()} className="flex flex-wrap gap-1">
        {MY_ISSUE_FILTERS.map((filter) => (
          <Link
            key={filter}
            to="/issues"
            search={{ ...search, filter, page: 1 }}
            aria-current={search.filter === filter ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5",
              search.filter === filter
                ? "bg-muted font-medium text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {FILTER_LABELS[filter]()}
          </Link>
        ))}
      </nav>
      <IssuesBrowser
        data={data}
        search={search}
        go={go}
        showRepo
        linkPage={(page) => ({ to: "/issues", search: { ...search, page } })}
      />
    </div>
  );
}

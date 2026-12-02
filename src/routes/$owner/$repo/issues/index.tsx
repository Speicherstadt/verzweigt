import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, stripSearchParams, useNavigate } from "@tanstack/react-router";
import { Milestone as MilestoneIcon, Plus } from "lucide-react";
import { z } from "zod";
import { FilterChip } from "~/components/IssueBits.tsx";
import { IssuesBrowser } from "~/components/IssuesBrowser.tsx";
import { buttonVariants } from "~/components/ui/button.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { issuesQuery, repoQuery, viewerQuery } from "~/queries/index.ts";

const searchSchema = z.object({
  state: z.enum(["open", "closed"]).default("open").catch("open"),
  q: z.string().default("").catch(""),
  // Ein Label mit Komma lässt sich bei Forgejo nicht filtern (labels wird an Kommas getrennt)
  label: z
    .string()
    .refine((label) => !label.includes(","))
    .default("")
    .catch(""),
  milestone: z.string().default("").catch(""),
  page: z.number().int().min(1).default(1).catch(1),
});

const DEFAULTS = { state: "open" as const, q: "", label: "", milestone: "", page: 1 };

const toFilters = (search: z.infer<typeof searchSchema>) => ({
  state: search.state,
  q: search.q,
  labels: search.label ? [search.label] : [],
  milestone: search.milestone,
  page: search.page,
});

export const Route = createFileRoute("/$owner/$repo/issues/")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(DEFAULTS)] },
  loaderDeps: ({ search }) => search,
  loader: ({ context, params, deps }) =>
    context.queryClient.ensureQueryData(issuesQuery({ ...params, ...toFilters(deps) })),
  head: ({ params }) => pageTitle(m.repo_tab_issues(), `${params.owner}/${params.repo}`),
  component: IssuesPage,
});

function IssuesPage() {
  const params = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data } = useSuspenseQuery(issuesQuery({ ...params, ...toFilters(search) }));
  const { data: viewer } = useSuspenseQuery(viewerQuery());
  const { data: repo } = useSuspenseQuery(repoQuery(params));
  const go = (next: Partial<typeof search>) => navigate({ search: { ...search, ...next } });
  const filters = [
    ...(search.label
      ? [{ key: "label", label: <FilterChip text={search.label} />, remove: () => go({ label: "", page: 1 }) }]
      : []),
    ...(search.milestone
      ? [
          {
            key: "milestone",
            label: <FilterChip text={search.milestone} milestone />,
            remove: () => go({ milestone: "", page: 1 }),
          },
        ]
      : []),
  ];
  return (
    <div className="flex flex-col gap-5 px-6 pt-6 pb-12 md:px-9">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to="/$owner/$repo/milestones"
          params={params}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <MilestoneIcon aria-hidden="true" />
          {m.milestones_title()}
        </Link>
        <span className="flex-1" />
        {viewer && !repo.archived ? (
          <Link to="/$owner/$repo/issues/new" params={params} className={buttonVariants({ size: "sm" })}>
            <Plus aria-hidden="true" />
            {m.issue_new()}
          </Link>
        ) : null}
      </div>
      <IssuesBrowser
        data={data}
        counts={data.counts}
        search={search}
        go={go}
        filters={filters}
        linkPage={(page) => ({ to: "/$owner/$repo/issues", params, search: { ...search, page } })}
      />
    </div>
  );
}

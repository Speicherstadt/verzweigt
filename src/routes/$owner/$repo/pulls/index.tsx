import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, stripSearchParams, useNavigate } from "@tanstack/react-router";
import { activeFilters } from "~/components/IssueBits.tsx";
import { IssuesBrowser } from "~/components/IssuesBrowser.tsx";
import { ISSUE_SEARCH_DEFAULTS, issueSearchSchema, toIssueFilters } from "~/lib/issue-search.ts";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { issuesQuery } from "~/queries/index.ts";

export const Route = createFileRoute("/$owner/$repo/pulls/")({
  validateSearch: issueSearchSchema,
  search: { middlewares: [stripSearchParams(ISSUE_SEARCH_DEFAULTS)] },
  loaderDeps: ({ search }) => search,
  loader: ({ context, params, deps }) =>
    context.queryClient.ensureQueryData(issuesQuery({ ...params, ...toIssueFilters(deps, "pulls") })),
  head: ({ params }) => pageTitle(m.repo_tab_pulls(), `${params.owner}/${params.repo}`),
  component: PullsPage,
});

/** Pull Requests eines Repos; neue legt man in Forgejo an (Vergleich zweier Branches) */
function PullsPage() {
  const params = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data } = useSuspenseQuery(issuesQuery({ ...params, ...toIssueFilters(search, "pulls") }));
  const go = (next: Partial<typeof search>) => navigate({ search: { ...search, ...next } });
  return (
    <div className="flex flex-col gap-5 px-6 pt-6 pb-12 md:px-9">
      <h2 className="sr-only">{m.repo_tab_pulls()}</h2>
      <IssuesBrowser
        data={data}
        counts={data.counts}
        search={search}
        go={go}
        filters={activeFilters(search, go)}
        pulls
        linkPage={(page) => ({ to: "/$owner/$repo/pulls", params, search: { ...search, page } })}
      />
    </div>
  );
}

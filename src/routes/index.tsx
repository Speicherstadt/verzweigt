import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { DashboardPage } from "~/components/DashboardPage.tsx";
import { EXPLORE_DEFAULTS, ExplorePage, exploreSearchSchema } from "~/components/ExplorePage.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { dashboardQuery, repoSearchQuery, viewerQuery } from "~/queries/index.ts";

/** Startseite: angemeldet das Dashboard, sonst Erkunden wie in Phase 1 */
export const Route = createFileRoute("/")({
  validateSearch: exploreSearchSchema,
  search: { middlewares: [stripSearchParams(EXPLORE_DEFAULTS)] },
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const viewer = await context.queryClient.ensureQueryData(viewerQuery());
    if (viewer) await context.queryClient.ensureQueryData(dashboardQuery({ page: deps.page }));
    else await context.queryClient.ensureQueryData(repoSearchQuery(deps));
    return { signedIn: viewer !== null };
  },
  head: ({ loaderData }) => pageTitle(loaderData?.signedIn ? m.dashboard_title() : m.explore_title()),
  component: Home,
});

function Home() {
  const search = Route.useSearch();
  const { data: viewer } = useSuspenseQuery(viewerQuery());
  return viewer ? <DashboardPage page={search.page} /> : <ExplorePage search={search} path="/" />;
}

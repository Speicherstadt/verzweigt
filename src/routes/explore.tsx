import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { EXPLORE_DEFAULTS, ExplorePage, exploreSearchSchema } from "~/components/ExplorePage.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { repoSearchQuery } from "~/queries/index.ts";

export const Route = createFileRoute("/explore")({
  validateSearch: exploreSearchSchema,
  search: { middlewares: [stripSearchParams(EXPLORE_DEFAULTS)] },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(repoSearchQuery(deps)),
  head: () => pageTitle(m.explore_title()),
  component: Explore,
});

function Explore() {
  return <ExplorePage search={Route.useSearch()} path="/explore" />;
}

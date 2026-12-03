import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { RepoHeader } from "~/components/RepoHeader.tsx";
import { RepoKeys } from "~/components/RepoKeys.tsx";
import { rememberRecent } from "~/lib/preferences.ts";
import { pageTitle } from "~/lib/title.ts";
import { repoQuery } from "~/queries/index.ts";

/** Rahmen aller Seiten eines Repos: Kopf mit Tabs, darunter die Seite; dazu die Tastenkürzel (RepoKeys) */
export const Route = createFileRoute("/$owner/$repo")({
  loader: async ({ context, params }) => {
    const repo = await context.queryClient.ensureQueryData(repoQuery(params));
    return { title: `${repo.owner}/${repo.name}` };
  },
  head: ({ loaderData }) => pageTitle(loaderData?.title),
  component: RepoLayout,
});

function RepoLayout() {
  const params = Route.useParams();
  const { data: repo } = useSuspenseQuery(repoQuery(params));
  const fullName = `${repo.owner}/${repo.name}`;
  useEffect(() => {
    rememberRecent(fullName);
  }, [fullName]);
  return (
    <RepoKeys repo={repo}>
      <div className="flex flex-col">
        <RepoHeader repo={repo} />
        <Outlet />
      </div>
    </RepoKeys>
  );
}

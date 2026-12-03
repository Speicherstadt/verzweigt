import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Collaborators } from "~/components/settings/Collaborators.tsx";
import { Teams } from "~/components/settings/Teams.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { collaborationQuery } from "~/queries/index.ts";

/** Mitarbeitende und, bei Organisationen, Teams mit Zugriff auf das Repo */
export const Route = createFileRoute("/$owner/$repo/settings/collaboration")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(collaborationQuery(params)),
  head: ({ params }) => pageTitle(m.settings_collaboration(), `${params.owner}/${params.repo}`),
  component: CollaborationPage,
});

function CollaborationPage() {
  const params = Route.useParams();
  const { data } = useSuspenseQuery(collaborationQuery(params));
  return (
    <>
      <Collaborators repoKey={params} collaborators={data.collaborators} />
      {data.teams ? <Teams repoKey={params} teams={data.teams} /> : null}
    </>
  );
}

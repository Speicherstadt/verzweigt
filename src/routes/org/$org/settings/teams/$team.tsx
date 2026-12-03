import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { TeamMembers, TeamRepos } from "~/components/settings/TeamAccess.tsx";
import { TeamSettings } from "~/components/settings/TeamDetail.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { orgRoleQuery, orgTeamQuery } from "~/queries/index.ts";

/**
 * Ein Team, wie /org/{org}/teams/{team} in Forgejo: Mitglieder, Repos und Einstellungen. Owner ändern alles, Mitglieder
 * des Teams sehen es lesend; andere bekommen 404 (loadTeamPage in src/server/org-calls.ts).
 */
export const Route = createFileRoute("/org/$org/settings/teams/$team")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(orgTeamQuery(params.org, params.team)),
  head: ({ params }) => pageTitle(params.team, m.settings_teams(), params.org),
  component: TeamPage,
});

function TeamPage() {
  const { org, team } = Route.useParams();
  const { data } = useSuspenseQuery(orgTeamQuery(org, team));
  const { data: role } = useSuspenseQuery(orgRoleQuery(org));
  const canEdit = role === "owner";
  return (
    <>
      <div className="flex flex-col gap-1">
        <Link
          to="/org/$org/settings/teams"
          params={{ org }}
          className="flex w-fit items-center gap-1.5 text-muted-foreground hover:text-foreground [&_svg]:size-4"
        >
          <ArrowLeft aria-hidden="true" />
          {m.settings_teams()}
        </Link>
        <h2 className="text-lg font-semibold tracking-tight">{data.team.name}</h2>
        {data.team.description ? <p className="text-muted-foreground">{data.team.description}</p> : null}
      </div>
      <TeamMembers org={org} page={data} canEdit={canEdit} />
      <TeamRepos org={org} page={data} canEdit={canEdit} />
      <TeamSettings org={org} team={data.team} canEdit={canEdit} />
    </>
  );
}

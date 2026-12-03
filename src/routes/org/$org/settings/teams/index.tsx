import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { OrgTeams } from "~/components/settings/OrgTeams.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { orgRoleQuery, orgTeamsQuery } from "~/queries/index.ts";

/** Teams der Organisation, wie /org/{org}/teams in Forgejo; anlegen nur für Owner */
export const Route = createFileRoute("/org/$org/settings/teams/")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(orgTeamsQuery(params.org)),
  head: ({ params }) => pageTitle(m.settings_teams(), params.org),
  component: OrgTeamsPage,
});

function OrgTeamsPage() {
  const { org } = Route.useParams();
  const { data } = useSuspenseQuery(orgTeamsQuery(org));
  const { data: role } = useSuspenseQuery(orgRoleQuery(org));
  return <OrgTeams org={org} teams={data} role={role} />;
}

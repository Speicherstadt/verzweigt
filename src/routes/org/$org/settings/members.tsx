import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { OrgMembers } from "~/components/settings/OrgMembers.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { orgMembersQuery, orgRoleQuery, viewerQuery } from "~/queries/index.ts";

/** Mitglieder der Organisation, wie /org/{org}/members in Forgejo; Owner entfernen, alle schalten sich sichtbar */
export const Route = createFileRoute("/org/$org/settings/members")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(orgMembersQuery(params.org)),
  head: ({ params }) => pageTitle(m.org_members(), params.org),
  component: OrgMembersPage,
});

function OrgMembersPage() {
  const { org } = Route.useParams();
  const { data } = useSuspenseQuery(orgMembersQuery(org));
  const { data: role } = useSuspenseQuery(orgRoleQuery(org));
  const { data: viewer } = useSuspenseQuery(viewerQuery());
  return <OrgMembers org={org} page={data} role={role} viewer={viewer?.login ?? ""} />;
}

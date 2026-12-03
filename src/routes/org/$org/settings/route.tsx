import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, Outlet, useParams } from "@tanstack/react-router";
import { Avatar } from "~/components/Avatar.tsx";
import { SettingsFrame } from "~/components/settings/SettingsFrame.tsx";
import { ORG_SETTINGS_SECTIONS } from "~/components/settings/sections.ts";
import type { Page } from "~/lib/forgejo-links.ts";
import { m } from "~/paraglide/messages.js";
import { orgRoleQuery, ownerQuery } from "~/queries/index.ts";
import { requireViewer } from "~/queries/require-viewer.ts";

/**
 * Einstellungen einer Organisation, wie /org/{org}/settings in Forgejo, dazu Mitglieder und Teams: nur angemeldet und
 * nur für Mitglieder, alle anderen bekommen 404 (reqOrgMembership in routers/api/v1/api.go). Profil und Actions gibt
 * es nur für Owner (reqOrgOwnership); die Routen prüfen das selbst.
 */
export const Route = createFileRoute("/org/$org/settings")({
  beforeLoad: ({ context, location }) => requireViewer(context.queryClient, location.href),
  loader: async ({ context, params }) => {
    const owner = await context.queryClient.ensureQueryData(ownerQuery(params.org));
    if (!owner.isOrg || !(await context.queryClient.ensureQueryData(orgRoleQuery(params.org)))) throw notFound();
  },
  component: OrgSettingsLayout,
});

/** Die Seite in Forgejo: Mitglieder und Teams liegen dort neben den Einstellungen, ein Team unter seinem Namen */
function forgejoPage(org: string, section: string, team: string | undefined): Page {
  if (section === "members") return { kind: "org-members", org };
  if (section === "teams") return { kind: "org-teams", org, team };
  return { kind: "org-settings", org, section };
}

function OrgSettingsLayout() {
  const { org } = Route.useParams();
  const { team } = useParams({ strict: false });
  const { data: owner } = useSuspenseQuery(ownerQuery(org));
  const { data: role } = useSuspenseQuery(orgRoleQuery(org));
  const sections =
    role === "owner" ? ORG_SETTINGS_SECTIONS : ORG_SETTINGS_SECTIONS.filter((section) => !("ownerOnly" in section));
  return (
    <SettingsFrame
      heading={
        <>
          <Avatar src={owner.avatar} name={owner.login} size={40} square />
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate text-xl font-semibold tracking-tight">
              {role === "owner" ? m.org_settings_title() : m.org_people_title()}
            </h1>
            <Link
              to="/$owner"
              params={{ owner: owner.login }}
              className="truncate text-muted-foreground hover:underline"
            >
              {owner.fullName || owner.login}
            </Link>
          </div>
        </>
      }
      sections={sections}
      params={{ org }}
      forgejoPage={(section) => forgejoPage(owner.login, section, team)}
    >
      <Outlet />
    </SettingsFrame>
  );
}

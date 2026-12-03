import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, Outlet } from "@tanstack/react-router";
import { Avatar } from "~/components/Avatar.tsx";
import { SettingsFrame } from "~/components/settings/SettingsFrame.tsx";
import { ORG_SETTINGS_SECTIONS } from "~/components/settings/sections.ts";
import { m } from "~/paraglide/messages.js";
import { orgAccessQuery, ownerQuery } from "~/queries/index.ts";
import { requireViewer } from "~/queries/require-viewer.ts";

/**
 * Einstellungen einer Organisation, wie /org/{org}/settings in Forgejo: nur angemeldet und nur für ihre Owner, alle
 * anderen bekommen 404 (reqOrgOwnership in routers/api/v1/api.go, im Forgejo-UI ebenso)
 */
export const Route = createFileRoute("/org/$org/settings")({
  beforeLoad: ({ context, location }) => requireViewer(context.queryClient, location.href),
  loader: async ({ context, params }) => {
    const owner = await context.queryClient.ensureQueryData(ownerQuery(params.org));
    if (!owner.isOrg || !(await context.queryClient.ensureQueryData(orgAccessQuery(params.org)))) throw notFound();
  },
  component: OrgSettingsLayout,
});

function OrgSettingsLayout() {
  const { org } = Route.useParams();
  const { data: owner } = useSuspenseQuery(ownerQuery(org));
  return (
    <SettingsFrame
      heading={
        <>
          <Avatar src={owner.avatar} name={owner.login} size={40} square />
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate text-xl font-semibold tracking-tight">{m.org_settings_title()}</h1>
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
      sections={ORG_SETTINGS_SECTIONS}
      params={{ org }}
      forgejoPage={(section) => ({ kind: "org-settings", org: owner.login, section })}
    >
      <Outlet />
    </SettingsFrame>
  );
}

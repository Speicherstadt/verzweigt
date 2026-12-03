import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { OrgDangerZone } from "~/components/settings/OrgDangerZone.tsx";
import { OrgAvatar, OrgProfileForm } from "~/components/settings/OrgProfileForm.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { orgProfileQuery, orgRoleQuery } from "~/queries/index.ts";

/** Profil, Avatar und Gefahrenzone der Organisation, nur für Owner; Mitglieder landen bei den Mitgliedern */
export const Route = createFileRoute("/org/$org/settings/")({
  loader: async ({ context, params }) => {
    if ((await context.queryClient.ensureQueryData(orgRoleQuery(params.org))) !== "owner") {
      throw redirect({ to: "/org/$org/settings/members", params });
    }
    await context.queryClient.ensureQueryData(orgProfileQuery(params.org));
  },
  head: ({ params }) => pageTitle(m.settings_profile(), params.org),
  component: OrgProfilePage,
});

function OrgProfilePage() {
  const { org } = Route.useParams();
  const { data } = useSuspenseQuery(orgProfileQuery(org));
  return (
    <>
      <OrgProfileForm profile={data} />
      <OrgAvatar profile={data} />
      <OrgDangerZone key={data.login} org={data.login} />
    </>
  );
}

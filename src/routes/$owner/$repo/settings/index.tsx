import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { DangerZone } from "~/components/settings/DangerZone.tsx";
import { AboutForm, DefaultBranchForm, FeaturesForm, PullRequestForm } from "~/components/settings/GeneralForms.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { refsQuery, repoSettingsQuery } from "~/queries/index.ts";

/** Allgemeine Einstellungen: Beschreibung und Sichtbarkeit, Bereiche, Pull Requests, Standard-Branch, Gefahrenzone */
export const Route = createFileRoute("/$owner/$repo/settings/")({
  loader: async ({ context, params }) => {
    const settings = await context.queryClient.ensureQueryData(repoSettingsQuery(params));
    if (!settings.empty) await context.queryClient.ensureQueryData(refsQuery(params));
  },
  head: ({ params }) => pageTitle(m.settings_general(), `${params.owner}/${params.repo}`),
  component: GeneralSettingsPage,
});

function GeneralSettingsPage() {
  const params = Route.useParams();
  const { data: settings } = useSuspenseQuery(repoSettingsQuery(params));
  return (
    <>
      <AboutForm settings={settings} />
      <FeaturesForm settings={settings} />
      {settings.options.hasPulls ? <PullRequestForm settings={settings} /> : null}
      {settings.empty ? null : <DefaultBranchForm settings={settings} />}
      <DangerZone settings={settings} />
    </>
  );
}

import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ActionsSettings, SettingsNotice } from "~/components/settings/ActionsSettings.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { actionsSettingsQuery, repoSettingsQuery } from "~/queries/index.ts";

/**
 * Secrets, Variablen und Runner des Repos. Die API erlaubt das nur Owners und nur mit eingeschalteten Actions
 * (reqOwner(unit.TypeActions) in routers/api/v1/api.go); Admins des Repos bekommen den Weg ins Forgejo-UI.
 */
export const Route = createFileRoute("/$owner/$repo/settings/actions")({
  loader: async ({ context, params }) => {
    const settings = await context.queryClient.ensureQueryData(repoSettingsQuery(params));
    if (settings.isOwner && settings.options.hasActions) {
      await context.queryClient.ensureQueryData(actionsSettingsQuery({ kind: "repo", ...params }));
    }
  },
  head: ({ params }) => pageTitle(m.settings_actions(), `${params.owner}/${params.repo}`),
  component: ActionsSettingsPage,
});

function ActionsSettingsPage() {
  const params = Route.useParams();
  const { data: settings } = useSuspenseQuery(repoSettingsQuery(params));
  const scope = { kind: "repo", ...params } as const;
  const available = settings.isOwner && settings.options.hasActions;
  const { data } = useQuery({ ...actionsSettingsQuery(scope), enabled: available });
  const page = { kind: "settings", ...params, section: "actions" } as const;
  if (!settings.options.hasActions) {
    return <SettingsNotice title={m.settings_actions()} text={m.actions_disabled()} page={page} />;
  }
  if (!settings.isOwner) {
    return <SettingsNotice title={m.settings_actions()} text={m.actions_owner_only()} page={page} />;
  }
  return data ? <ActionsSettings scope={scope} settings={data} /> : null;
}

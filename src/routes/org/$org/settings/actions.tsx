import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ActionsSettings } from "~/components/settings/ActionsSettings.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { actionsSettingsQuery } from "~/queries/index.ts";

/** Secrets, Variablen und Runner der Organisation; sie gelten für alle ihre Repos */
export const Route = createFileRoute("/org/$org/settings/actions")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(actionsSettingsQuery({ kind: "org", org: params.org })),
  head: ({ params }) => pageTitle(m.settings_actions(), params.org),
  component: OrgActionsPage,
});

function OrgActionsPage() {
  const { org } = Route.useParams();
  const scope = { kind: "org", org } as const;
  const { data } = useSuspenseQuery(actionsSettingsQuery(scope));
  return <ActionsSettings scope={scope} settings={data} />;
}

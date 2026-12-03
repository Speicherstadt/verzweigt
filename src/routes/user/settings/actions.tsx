import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ActionsSettings } from "~/components/settings/ActionsSettings.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { actionsSettingsQuery } from "~/queries/index.ts";

/** Secrets, Variablen und Runner der angemeldeten Person; sie gelten für alle ihre Repos */
export const Route = createFileRoute("/user/settings/actions")({
  loader: ({ context }) => context.queryClient.ensureQueryData(actionsSettingsQuery({ kind: "user" })),
  head: () => pageTitle(m.settings_actions(), m.user_settings_title()),
  component: UserActionsPage,
});

function UserActionsPage() {
  const scope = { kind: "user" } as const;
  const { data } = useSuspenseQuery(actionsSettingsQuery(scope));
  return <ActionsSettings scope={scope} settings={data} />;
}

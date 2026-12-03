import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { OAuthApps } from "~/components/settings/OAuthApps.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { oauthAppsQuery } from "~/queries/index.ts";

/**
 * OAuth2-Anwendungen der angemeldeten Person. Tokens legt die API nur mit Passwort an (reqBasicOrRevProxyAuth in
 * routers/api/v1/api.go), dafür gibt es „Agenten verbinden“.
 */
export const Route = createFileRoute("/user/settings/applications")({
  loader: ({ context }) => context.queryClient.ensureQueryData(oauthAppsQuery()),
  head: () => pageTitle(m.settings_applications(), m.user_settings_title()),
  component: ApplicationsPage,
});

function ApplicationsPage() {
  const { data } = useSuspenseQuery(oauthAppsQuery());
  return <OAuthApps apps={data} />;
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PullMirror, PushMirrors } from "~/components/settings/Mirrors.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { pushMirrorsQuery, repoSettingsQuery } from "~/queries/index.ts";

/** Mirrors: bei einem Pull-Mirror sein Abgleich, dazu die Push-Mirrors (im Forgejo-UI auf der allgemeinen Seite) */
export const Route = createFileRoute("/$owner/$repo/settings/mirrors")({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(repoSettingsQuery(params)),
      context.queryClient.ensureQueryData(pushMirrorsQuery(params)),
    ]),
  head: ({ params }) => pageTitle(m.settings_mirrors(), `${params.owner}/${params.repo}`),
  component: MirrorsPage,
});

function MirrorsPage() {
  const params = Route.useParams();
  const { data: settings } = useSuspenseQuery(repoSettingsQuery(params));
  const { data: mirrors } = useSuspenseQuery(pushMirrorsQuery(params));
  return (
    <>
      {settings.pullMirror ? <PullMirror settings={settings} /> : null}
      <PushMirrors repoKey={params} mirrors={mirrors} />
    </>
  );
}

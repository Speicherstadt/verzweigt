import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { DeployKeys } from "~/components/settings/DeployKeys.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { deployKeysQuery } from "~/queries/index.ts";

export const Route = createFileRoute("/$owner/$repo/settings/keys")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(deployKeysQuery(params)),
  head: ({ params }) => pageTitle(m.settings_keys(), `${params.owner}/${params.repo}`),
  component: DeployKeysPage,
});

function DeployKeysPage() {
  const params = Route.useParams();
  const { data: keys } = useSuspenseQuery(deployKeysQuery(params));
  return <DeployKeys repoKey={params} keys={keys} />;
}

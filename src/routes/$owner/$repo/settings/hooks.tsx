import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Webhooks } from "~/components/settings/Webhooks.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { webhooksQuery } from "~/queries/index.ts";

export const Route = createFileRoute("/$owner/$repo/settings/hooks")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(webhooksQuery(params)),
  head: ({ params }) => pageTitle(m.settings_hooks(), `${params.owner}/${params.repo}`),
  component: WebhooksPage,
});

function WebhooksPage() {
  const params = Route.useParams();
  const { data: hooks } = useSuspenseQuery(webhooksQuery(params));
  return <Webhooks repoKey={params} hooks={hooks} />;
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Webhooks } from "~/components/settings/Webhooks.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { webhooksQuery } from "~/queries/index.ts";

export const Route = createFileRoute("/$owner/$repo/settings/hooks")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(webhooksQuery({ kind: "repo", ...params })),
  head: ({ params }) => pageTitle(m.settings_hooks(), `${params.owner}/${params.repo}`),
  component: WebhooksPage,
});

function WebhooksPage() {
  const { owner, repo } = Route.useParams();
  const scope = { kind: "repo", owner, repo } as const;
  const { data: hooks } = useSuspenseQuery(webhooksQuery(scope));
  return <Webhooks scope={scope} hooks={hooks} />;
}

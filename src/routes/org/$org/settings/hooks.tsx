import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Webhooks } from "~/components/settings/Webhooks.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { webhooksQuery } from "~/queries/index.ts";
import { requireOrgOwner } from "~/queries/require-viewer.ts";

/** Webhooks der Organisation, nur für Owner; sie lösen für Ereignisse in allen ihren Repos aus */
export const Route = createFileRoute("/org/$org/settings/hooks")({
  loader: async ({ context, params }) => {
    await requireOrgOwner(context.queryClient, params.org);
    await context.queryClient.ensureQueryData(webhooksQuery({ kind: "org", org: params.org }));
  },
  head: ({ params }) => pageTitle(m.settings_hooks(), params.org),
  component: OrgWebhooksPage,
});

function OrgWebhooksPage() {
  const { org } = Route.useParams();
  const scope = { kind: "org", org } as const;
  const { data: hooks } = useSuspenseQuery(webhooksQuery(scope));
  return <Webhooks scope={scope} hooks={hooks} />;
}

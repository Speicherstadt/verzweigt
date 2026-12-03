import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { TagRules } from "~/components/settings/TagRules.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { ownerQuery, tagRulesQuery } from "~/queries/index.ts";

export const Route = createFileRoute("/$owner/$repo/settings/tags")({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(tagRulesQuery(params)),
      context.queryClient.ensureQueryData(ownerQuery(params.owner)),
    ]),
  head: ({ params }) => pageTitle(m.settings_tags(), `${params.owner}/${params.repo}`),
  component: TagRulesPage,
});

function TagRulesPage() {
  const params = Route.useParams();
  const { data: rules } = useSuspenseQuery(tagRulesQuery(params));
  const { data: owner } = useSuspenseQuery(ownerQuery(params.owner));
  return <TagRules repoKey={params} rules={rules} isOrg={owner.isOrg} />;
}

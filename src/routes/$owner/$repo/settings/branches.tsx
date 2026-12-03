import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BranchRules } from "~/components/settings/BranchRules.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { branchRulesQuery } from "~/queries/index.ts";

export const Route = createFileRoute("/$owner/$repo/settings/branches")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(branchRulesQuery(params)),
  head: ({ params }) => pageTitle(m.settings_branches(), `${params.owner}/${params.repo}`),
  component: BranchRulesPage,
});

function BranchRulesPage() {
  const params = Route.useParams();
  const { data: rules } = useSuspenseQuery(branchRulesQuery(params));
  return <BranchRules repoKey={params} rules={rules} />;
}

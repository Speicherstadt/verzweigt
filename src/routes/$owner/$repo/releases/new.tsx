import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Package } from "lucide-react";
import { EmptyState } from "~/components/EmptyState.tsx";
import { NewReleaseForm } from "~/components/releases/NewReleaseForm.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { refsQuery, repoQuery } from "~/queries/index.ts";
import { requireViewer } from "~/queries/require-viewer.ts";

/** Neues Release; nur angemeldet, das Formular nur mit Schreibrecht in einem Repo mit Commits */
export const Route = createFileRoute("/$owner/$repo/releases/new")({
  beforeLoad: ({ context, location }) => requireViewer(context.queryClient, location.href),
  loader: async ({ context, params }) => {
    const repo = await context.queryClient.ensureQueryData(repoQuery(params));
    if (repo.canPush && !repo.archived && !repo.empty) await context.queryClient.ensureQueryData(refsQuery(params));
  },
  head: ({ params }) => pageTitle(m.release_new(), `${params.owner}/${params.repo}`),
  component: NewReleasePage,
});

function NewReleasePage() {
  const params = Route.useParams();
  const { data: repo } = useSuspenseQuery(repoQuery(params));
  return (
    <div className="flex max-w-4xl flex-col gap-5 px-6 pt-6 pb-12 md:px-9">
      <h2 className="text-lg font-semibold">{m.release_new()}</h2>
      {repo.canPush && !repo.archived && !repo.empty ? (
        <NewReleaseForm repoKey={params} defaultBranch={repo.defaultBranch} />
      ) : (
        <section className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={<Package aria-hidden="true" />}
            title={m.release_denied_title()}
            text={m.release_denied_text()}
          />
        </section>
      )}
    </div>
  );
}

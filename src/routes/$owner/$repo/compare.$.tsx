import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { GitCompareArrows } from "lucide-react";
import type { ReactNode } from "react";
import { CommitList } from "~/components/CommitList.tsx";
import { EmptyState } from "~/components/EmptyState.tsx";
import { CompareFiles } from "~/components/pull/CompareFiles.tsx";
import { CompareRefs } from "~/components/pull/CompareRefs.tsx";
import { NewPullForm } from "~/components/pull/NewPullForm.tsx";
import { type CompareInfo, isForkHead, parseBasehead } from "~/lib/compare.ts";
import type { Page } from "~/lib/forgejo-links.ts";
import { commitTitle } from "~/lib/format.ts";
import { pageTitle } from "~/lib/title.ts";
import type { Repo, Viewer } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { appInfoQuery, compareQuery, repoQuery, viewerQuery } from "~/queries/index.ts";

/** Ob es etwas zu vergleichen gibt; sonst fragt die Seite Forgejo gar nicht erst */
const comparable = (base: string, head: string) => base !== head && !isForkHead(head);

/**
 * Vergleich zweier Branches mit Commits und geänderten Dateien, darüber das Formular für einen neuen Pull Request.
 * URL wie in Forgejo: `/{owner}/{repo}/compare/{base}...{head}` (routers/web/web.go, CompareDiff in
 * routers/web/repo/compare.go).
 */
export const Route = createFileRoute("/$owner/$repo/compare/$")({
  loader: async ({ context, params }) => {
    const repo = await context.queryClient.ensureQueryData(repoQuery(params));
    const { base, head } = parseBasehead(params._splat ?? "", repo.defaultBranch);
    if (comparable(base, head)) await context.queryClient.ensureQueryData(compareQuery({ ...params, base, head }));
    const forgejoPage: Page = { kind: "compare", owner: params.owner, repo: params.repo, base, head };
    return { forgejoPage };
  },
  head: ({ params }) => pageTitle(m.compare_title(), `${params.owner}/${params.repo}`),
  component: ComparePage,
});

function ComparePage() {
  const { owner, repo: name, _splat } = Route.useParams();
  const { data: repo } = useSuspenseQuery(repoQuery({ owner, repo: name }));
  const { data: viewer } = useSuspenseQuery(viewerQuery());
  const { base, head } = parseBasehead(_splat ?? "", repo.defaultBranch);
  const { data: compare } = useQuery({
    ...compareQuery({ owner, repo: name, base, head }),
    enabled: comparable(base, head),
  });
  return (
    <div className="flex flex-col gap-5 px-6 pt-6 pb-12 md:px-9">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{m.compare_title()}</h2>
        <p className="text-muted-foreground">{m.compare_text()}</p>
      </div>
      <CompareRefs owner={owner} repo={name} base={base} head={head} />
      <CompareBody repo={repo} viewer={viewer} base={base} head={head} compare={compare} />
    </div>
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <section className="rounded-xl border border-border bg-surface">
      <EmptyState icon={<GitCompareArrows aria-hidden="true" />} title={title} text={text} />
    </section>
  );
}

function CompareBody({
  repo,
  viewer,
  base,
  head,
  compare,
}: {
  repo: Repo;
  viewer: Viewer | null;
  base: string;
  head: string;
  compare: CompareInfo | null | undefined;
}): ReactNode {
  const repoKey = { owner: repo.owner, repo: repo.name };
  if (isForkHead(head)) return <Notice title={m.compare_fork_title()} text={m.compare_fork_text()} />;
  if (base === head) return <Notice title={m.compare_same_title()} text={m.compare_same_text()} />;
  if (compare === undefined) return <p className="text-muted-foreground">{m.loading()}</p>;
  if (compare === null) return <Notice title={m.compare_missing_title()} text={m.compare_missing_text()} />;
  if (compare.totalCommits === 0)
    return <Notice title={m.compare_nothing_title()} text={m.compare_nothing_text({ base, head })} />;
  const single = compare.totalCommits === 1 ? compare.commits[0] : undefined;
  return (
    <>
      <CreateArea
        repo={repo}
        viewer={viewer}
        returnTo={`/${repo.owner}/${repo.name}/compare/${base}...${head}`}
        form={
          <NewPullForm
            repoKey={repoKey}
            base={base}
            head={head}
            suggestedTitle={single ? commitTitle(single.message) : head}
          />
        }
      />
      <section aria-labelledby="compare-commits" className="flex flex-col">
        <h3 id="compare-commits" className="font-medium">
          {m.compare_commits({ count: compare.totalCommits })}
        </h3>
        <CommitList owner={repo.owner} repo={repo.name} commits={compare.commits} />
        {compare.commits.length < compare.totalCommits ? (
          <p className="px-4 pt-2 text-[13px] text-muted-foreground">
            {m.compare_commits_more({ shown: compare.commits.length })}
          </p>
        ) : null}
      </section>
      <CompareFiles owner={repo.owner} repo={repo.name} head={head} files={compare.files} />
    </>
  );
}

/** Das Formular für angemeldete Personen; sonst, warum es fehlt (archiviert, ohne Pull Requests, nicht angemeldet) */
function CreateArea({
  repo,
  viewer,
  returnTo,
  form,
}: {
  repo: Repo;
  viewer: Viewer | null;
  returnTo: string;
  form: ReactNode;
}) {
  const { data: app } = useSuspenseQuery(appInfoQuery());
  if (repo.archived || !repo.hasPulls) return null;
  if (viewer) return form;
  if (!app.loginEnabled) return null;
  return (
    <p className="rounded-xl border border-border px-4 py-3 text-muted-foreground">
      <a
        href={`/auth/login?redirect=${encodeURIComponent(returnTo)}`}
        className="font-medium text-foreground underline-offset-4 hover:underline"
      >
        {m.sign_in()}
      </a>{" "}
      {m.compare_sign_in()}
    </p>
  );
}

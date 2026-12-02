import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { LockKeyhole } from "lucide-react";
import { CommentForm } from "~/components/issue/CommentForm.tsx";
import { IssueHeader } from "~/components/issue/IssueHeader.tsx";
import { IssueSidebar } from "~/components/issue/IssueSidebar.tsx";
import { IssueTimeline } from "~/components/issue/IssueTimeline.tsx";
import { OpenInForgejo } from "~/components/OpenInForgejo.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { issueQuery, viewerQuery } from "~/queries/index.ts";

const toNumber = (value: string) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : null);

export const Route = createFileRoute("/$owner/$repo/issues/$number")({
  loader: async ({ context, params }) => {
    const number = toNumber(params.number);
    if (number === null) throw notFound();
    const page = await context.queryClient.ensureQueryData(issueQuery({ ...params, number }));
    return { title: `${page.issue.title} #${number}` };
  },
  head: ({ params, loaderData }) => pageTitle(loaderData?.title, `${params.owner}/${params.repo}`),
  component: IssueRoute,
});

function IssueRoute() {
  const { owner, repo, number } = Route.useParams();
  const { data: page } = useSuspenseQuery(issueQuery({ owner, repo, number: toNumber(number) ?? 0 }));
  const { data: viewer } = useSuspenseQuery(viewerQuery());
  const { issue, canTriage, canComment } = page;
  const isAuthor = viewer?.login === issue.author.login;
  return (
    <div className="flex flex-col gap-6 px-6 pt-6 pb-12 md:px-9">
      <div className="flex flex-col gap-1">
        <div className="flex justify-end">
          <OpenInForgejo page={{ kind: "issue", owner, repo, number: issue.number }} />
        </div>
        <IssueHeader owner={owner} repo={repo} issue={issue} canEdit={isAuthor || canTriage} />
      </div>
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <IssueTimeline owner={owner} repo={repo} page={page} viewer={viewer} />
          {canComment ? (
            <CommentForm owner={owner} repo={repo} issue={issue} canClose={isAuthor || canTriage} />
          ) : viewer ? (
            <p className="flex items-center gap-2 rounded-lg border border-border px-4 py-3 text-muted-foreground">
              <LockKeyhole aria-hidden="true" className="size-4" />
              {m.issue_locked()}
            </p>
          ) : (
            <p className="rounded-lg border border-border px-4 py-3 text-muted-foreground">
              <a
                href={`/auth/login?redirect=${encodeURIComponent(`/${owner}/${repo}/issues/${issue.number}`)}`}
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                {m.sign_in()}
              </a>{" "}
              {m.issue_sign_in_to_comment()}
            </p>
          )}
        </div>
        <IssueSidebar owner={owner} repo={repo} page={page} />
      </div>
    </div>
  );
}

import { Fragment, type ReactNode } from "react";
import type { IssuePage, TimelineItem, Viewer } from "~/lib/types.ts";
import { editComment, editIssue } from "~/server/fns/issue-actions.ts";
import { CommentCard } from "./CommentCard.tsx";
import { commentEditor } from "./permissions.ts";
import { TimelineEvent } from "./TimelineEvent.tsx";
import { useIssueAction } from "./use-issue-action.ts";

/** Text des Issues, dann Kommentare und Ereignisse in der Reihenfolge von Forgejo */
export function IssueTimeline({
  owner,
  repo,
  page,
  viewer,
  canEditIssue,
  renderReview,
}: {
  owner: string;
  repo: string;
  page: IssuePage;
  viewer: Viewer | null;
  /** Titel und Text des Issues: im gesperrten Issue nur mit Schreibrecht (req_edit_issue.go) */
  canEditIssue: boolean;
  /** Reviews eines Pull Requests mit Zustand und Fäden; ohne fehlen sie */
  renderReview?: (item: TimelineItem) => ReactNode;
}) {
  const { issue, timeline } = page;
  const key = { owner, repo, number: issue.number };
  const saveBody = useIssueAction(key, (body: string) => editIssue({ data: { ...key, body } }));
  const saveComment = useIssueAction(key, ({ id, body }: { id: number; body: string }) =>
    editComment({ data: { owner, repo, id, body } }),
  );
  const mayEdit = commentEditor(page, viewer);
  return (
    <div className="flex flex-col gap-3">
      <CommentCard
        owner={owner}
        repo={repo}
        author={issue.author}
        createdAt={issue.createdAt}
        edited={false}
        body={issue.body}
        bodyHtml={issue.bodyHtml}
        canEdit={canEditIssue}
        onSave={(body) => saveBody.mutateAsync(body)}
      />
      {timeline.map((item) =>
        item.kind === "review" ? (
          <Fragment key={item.id}>{renderReview?.(item)}</Fragment>
        ) : item.kind === "comment" ? (
          <CommentCard
            key={item.id}
            owner={owner}
            repo={repo}
            author={item.actor}
            createdAt={item.createdAt}
            edited={item.updatedAt !== item.createdAt}
            body={item.body}
            bodyHtml={item.bodyHtml}
            canEdit={mayEdit(item.actor.login)}
            onSave={(body) => saveComment.mutateAsync({ id: item.id, body })}
          />
        ) : (
          <TimelineEvent key={item.id} item={item} owner={owner} repo={repo} isPull={issue.isPull} />
        ),
      )}
    </div>
  );
}

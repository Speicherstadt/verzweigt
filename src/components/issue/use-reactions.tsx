import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { mutationErrorText } from "~/components/mutation-error.ts";
import { groupReactions, reactionCommentIds } from "~/lib/reactions.ts";
import type { IssuePage, Viewer } from "~/lib/types.ts";
import { reactionsQuery } from "~/queries/index.ts";
import { REACTION_COMMENT_LIMIT, toggleReaction } from "~/server/fns/reactions.ts";
import { Reactions } from "./Reactions.tsx";

type Toggle = { commentId?: number; content: string; add: boolean };

/**
 * Lädt die Reaktionen eines Issues und seiner letzten Kommentare nach dem Text und liefert die Leiste je Ziel: das
 * Issue selbst (ohne `commentId`) oder einen Kommentar. Reagieren darf, wer kommentieren darf; Forgejo verlangt im
 * gesperrten Issue Schreibrecht (reqIssueUnlockedOrCanWrite in routers/api/v1/api.go). Kommentare außerhalb der
 * geladenen zeigen keine Leiste.
 */
export function useReactions(
  owner: string,
  repo: string,
  page: Pick<IssuePage, "issue" | "timeline" | "canComment">,
  viewer: Viewer | null,
): (commentId?: number) => ReactNode {
  const number = page.issue.number;
  const comments = reactionCommentIds(page.timeline, REACTION_COMMENT_LIMIT);
  const { data } = useQuery(reactionsQuery({ owner, repo, number, comments }));
  const client = useQueryClient();
  const toggle = useMutation({
    mutationFn: ({ commentId, content, add }: Toggle) =>
      toggleReaction({ data: { owner, repo, number, commentId, content, add } }),
    onSettled: () => client.invalidateQueries({ queryKey: ["reactions", owner, repo, number] }),
  });
  return (commentId) => {
    if (!data) return null;
    const reactions = commentId === undefined ? data.issue : data.comments[commentId];
    if (!reactions) return null;
    const failed = toggle.error && toggle.variables?.commentId === commentId;
    return (
      <Reactions
        groups={groupReactions(reactions, data.allowed, viewer?.login ?? null)}
        allowed={data.allowed}
        canReact={page.canComment}
        busy={toggle.isPending}
        error={failed ? mutationErrorText(toggle.error) : null}
        onToggle={(content, add) => toggle.mutate({ commentId, content, add })}
      />
    );
  };
}

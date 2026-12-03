import type { IssueReactions, Reaction } from "../lib/reactions.ts";
import { call, callNoContent, forgejo } from "./forgejo/client.ts";
import type { Result } from "./forgejo/errors.ts";
import type { components } from "./forgejo/schema.gen.ts";

/**
 * Reaktionen lesen und umschalten (routers/api/v1/repo/issue_reaction.go). Forgejo liefert eine leere Liste als null
 * und antwortet auf das Entfernen mit 200 ohne Text.
 */

/** Gleichzeitige Anfragen für die Reaktionen der Kommentare */
const PARALLEL = 8;

export const toReaction = (reaction: components["schemas"]["Reaction"]): Reaction => ({
  content: reaction.content ?? "",
  login: reaction.user?.login ?? "",
});

const toReactions = (result: Result<components["schemas"]["Reaction"][] | null>): Reaction[] =>
  result.ok ? (result.data ?? []).map(toReaction) : [];

/** Wendet `task` auf alle Einträge an, höchstens `limit` gleichzeitig; die Ergebnisse in der Reihenfolge der Eingabe */
export async function mapLimit<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/**
 * Die erlaubten Reaktionen der Instanz, die des Issues und die der genannten Kommentare. Ohne Seitenangabe liefert
 * Forgejo alle Reaktionen des Issues auf einmal (FindReactions in models/issues/reaction.go paginiert nur mit `page`).
 * Ein Kommentar, der nicht (mehr) existiert, hat keine Reaktionen.
 */
export async function loadReactions(
  owner: string,
  repo: string,
  number: number,
  commentIds: number[],
): Promise<Result<IssueReactions>> {
  const [settings, issue, comments] = await Promise.all([
    call(() => forgejo().GET("/settings/ui")),
    call(() =>
      forgejo().GET("/repos/{owner}/{repo}/issues/{index}/reactions", {
        params: { path: { owner, repo, index: number } },
      }),
    ),
    mapLimit(commentIds, PARALLEL, async (id) => {
      const result = await call(() =>
        forgejo().GET("/repos/{owner}/{repo}/issues/comments/{id}/reactions", {
          params: { path: { owner, repo, id } },
        }),
      );
      return [id, toReactions(result)] as const;
    }),
  ]);
  if (!issue.ok) return issue;
  return {
    ok: true,
    data: {
      allowed: settings.ok ? (settings.data.allowed_reactions ?? []) : [],
      issue: toReactions(issue),
      comments: Object.fromEntries(comments),
    },
  };
}

export type ReactionTarget = { owner: string; repo: string; number: number; commentId?: number };

/**
 * Setzt oder entfernt eine Reaktion am Issue oder, mit `commentId`, an einem Kommentar. Forgejo antwortet auf eine
 * schon vorhandene Reaktion mit 200 statt einem Fehler und lehnt nicht erlaubte mit 403 ab
 * (ErrForbiddenIssueReaction in models/issues/reaction.go).
 */
export function changeReaction(target: ReactionTarget, content: string, add: boolean): Promise<Result<true>> {
  const { owner, repo, number, commentId } = target;
  const body = { content };
  if (commentId !== undefined) {
    const params = { path: { owner, repo, id: commentId } };
    const path = "/repos/{owner}/{repo}/issues/comments/{id}/reactions" as const;
    return callNoContent(() =>
      add ? forgejo().POST(path, { params, body }) : forgejo().DELETE(path, { params, body }),
    );
  }
  const params = { path: { owner, repo, index: number } };
  const path = "/repos/{owner}/{repo}/issues/{index}/reactions" as const;
  return callNoContent(() => (add ? forgejo().POST(path, { params, body }) : forgejo().DELETE(path, { params, body })));
}

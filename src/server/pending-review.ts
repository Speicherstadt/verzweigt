import { call, callNoContent, forgejo } from "./forgejo/client.ts";

type PullPath = { owner: string; repo: string; index: number };
export type PendingReview = { id: number; comments: Set<number> };

/** Das ausstehende Review der Person (`PENDING`), mit den IDs seiner Kommentare; ohne eins null */
export async function ownPendingReview(path: PullPath, login: string): Promise<PendingReview | null> {
  const reviews = await call(() => forgejo().GET("/repos/{owner}/{repo}/pulls/{index}/reviews", { params: { path } }));
  if (!reviews.ok) return null;
  const pending = reviews.data.find((review) => review.state === "PENDING" && review.user?.login === login);
  if (!pending?.id) return null;
  const id = pending.id;
  const comments = await call(() =>
    forgejo().GET("/repos/{owner}/{repo}/pulls/{index}/reviews/{id}/comments", { params: { path: { ...path, id } } }),
  );
  return { id, comments: new Set(comments.ok ? comments.data.map((comment) => comment.id ?? 0) : []) };
}

/**
 * Räumt nach einem gescheiterten Review auf. Forgejo legt die Zeilenkommentare einzeln im ausstehenden Review an und
 * bricht beim ersten Fehler ab (CreatePullReview in routers/api/v1/repo/pull_review.go); die schon angelegten blieben
 * liegen und gingen beim nächsten Review ein zweites Mal hinaus. Entfernt wird nur, was dieser Versuch angelegt hat:
 * ein vorher schon ausstehendes Review (etwa aus dem Forgejo-UI) behält seine Kommentare.
 */
export async function discardAddedComments(path: PullPath, login: string, before: PendingReview | null) {
  const after = await ownPendingReview(path, login);
  if (!after) return;
  if (!before || before.id !== after.id) {
    await callNoContent(() =>
      forgejo().DELETE("/repos/{owner}/{repo}/pulls/{index}/reviews/{id}", {
        params: { path: { ...path, id: after.id } },
      }),
    );
    return;
  }
  const added = [...after.comments].filter((id) => !before.comments.has(id));
  await Promise.all(
    added.map((comment) =>
      callNoContent(() =>
        forgejo().DELETE("/repos/{owner}/{repo}/pulls/{index}/reviews/{id}/comments/{comment}", {
          params: { path: { ...path, id: after.id, comment } },
        }),
      ),
    ),
  );
}

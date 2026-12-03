import { lastHunkLine, lineInPatch } from "./diff.ts";
import type { ReviewThread } from "./types.ts";

/** Ein Zeilenkommentar, der mit dem nächsten Review abgeschickt wird */
export type Draft = { id: string; path: string; side: "old" | "new"; line: number; body: string };

export type LineNotes = { threads: ReviewThread[]; drafts: Draft[] };

/**
 * Ob ein Faden an seiner Zeile im aktuellen Diff steht. Forgejo nennt in `commit_id` und der Zeile den Commit, der die
 * Zeile zuletzt geändert hat (CreateCodeCommentKnownReviewID in services/pull/review.go), nicht den Kopf; verglichen
 * wird deshalb der Inhalt: die letzte Zeile des Ausschnitts mit der Zeile im Patch.
 */
export function threadFits(thread: ReviewThread, patch: string): boolean {
  const expected = lastHunkLine(thread.diffHunk);
  return expected !== null && lineInPatch(patch, thread.side, thread.line) === expected;
}

/** Für die Diff-Ansicht: je Seite und Zeile einer Datei die Fäden, die zum Diff passen, und die Entwürfe */
export function notesForFile(
  path: string,
  patch: string,
  threads: ReviewThread[],
  drafts: Draft[],
): { oldFile: Record<string, { data: LineNotes }>; newFile: Record<string, { data: LineNotes }> } {
  const result = { oldFile: {}, newFile: {} } as {
    oldFile: Record<string, { data: LineNotes }>;
    newFile: Record<string, { data: LineNotes }>;
  };
  const slot = (side: "old" | "new", line: number) => {
    const target = side === "old" ? result.oldFile : result.newFile;
    target[line] ??= { data: { threads: [], drafts: [] } };
    return target[line].data;
  };
  for (const thread of threads)
    if (thread.path === path && threadFits(thread, patch)) slot(thread.side, thread.line).threads.push(thread);
  for (const draft of drafts) if (draft.path === path) slot(draft.side, draft.line).drafts.push(draft);
  return result;
}

/** Schlüssel im sessionStorage: je Pull Request und Kopf-Commit, damit Entwürfe nicht an einem anderen Diff hängen */
export const draftKey = (owner: string, repo: string, number: number, headSha: string) =>
  `verzweigt:review:${owner}/${repo}#${number}@${headSha}`;

/** Gelesene Entwürfe; was nicht passt (alt, verändert), fällt weg */
export function parseDrafts(text: string | null): Draft[] {
  try {
    const value: unknown = JSON.parse(text ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is Draft =>
        typeof item?.id === "string" &&
        typeof item.path === "string" &&
        (item.side === "old" || item.side === "new") &&
        Number.isInteger(item.line) &&
        item.line > 0 &&
        typeof item.body === "string",
    );
  } catch {
    return [];
  }
}

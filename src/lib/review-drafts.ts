import { lastHunkLine, lineInPatch, patchLines } from "./diff.ts";
import type { ReviewThread } from "./types.ts";

/** Ein Zeilenkommentar, der mit dem nächsten Review abgeschickt wird; `text` ist der Inhalt der Zeile beim Anlegen */
export type Draft = { id: string; path: string; side: "old" | "new"; line: number; text: string; body: string };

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
  paths: { old: string; new: string },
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
    if (thread.path === paths[thread.side] && threadFits(thread, patch))
      slot(thread.side, thread.line).threads.push(thread);
  for (const draft of drafts) if (draft.path === paths[draft.side]) slot(draft.side, draft.line).drafts.push(draft);
  return result;
}

/** Schlüssel im sessionStorage: je Pull Request, damit Entwürfe einen neuen Push überstehen wie in Forgejo */
export const draftKey = (owner: string, repo: string, number: number) => `verzweigt:review:${owner}/${repo}#${number}`;

/**
 * Legt Entwürfe an ihre Zeile im aktuellen Diff. Nach einem Push kann sich die Nummer verschoben haben: Steht an ihr
 * nicht mehr derselbe Inhalt, wandert der Entwurf zu der einzigen Zeile mit diesem Inhalt; gibt es keine oder mehrere,
 * bleibt er übrig (`stray`) und geht nicht mit dem Review hinaus, damit er nicht an fremdem Code landet. Ist der
 * Patch einer Datei noch nicht geladen (`null`), bleibt ihr Entwurf unverändert.
 */
export function placeDrafts(
  files: { paths: { old: string; new: string }; patch: string | null }[],
  drafts: Draft[],
): { placed: Draft[]; stray: Draft[] } {
  const placed: Draft[] = [];
  const stray: Draft[] = [];
  for (const draft of drafts) {
    const file = files.find((candidate) => candidate.paths[draft.side] === draft.path);
    if (file?.patch === null) {
      placed.push(draft);
      continue;
    }
    const line = file ? lineOf(file.patch, draft) : null;
    if (line === null) stray.push(draft);
    else placed.push(line === draft.line ? draft : { ...draft, line });
  }
  return { placed, stray };
}

function lineOf(patch: string, draft: Draft): number | null {
  if (lineInPatch(patch, draft.side, draft.line) === draft.text) return draft.line;
  const matches = patchLines(patch, draft.side).filter(([, text]) => text === draft.text);
  return matches.length === 1 ? (matches[0]?.[0] ?? null) : null;
}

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
        typeof item.text === "string" &&
        typeof item.body === "string",
    );
  } catch {
    return [];
  }
}

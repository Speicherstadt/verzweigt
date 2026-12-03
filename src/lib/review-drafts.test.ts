import { describe, expect, it } from "vitest";
import { lastHunkLine, lineInPatch } from "./diff.ts";
import { notesForFile, parseDrafts, placeDrafts } from "./review-drafts.ts";
import type { ReviewThread } from "./types.ts";

const PATCH = [
  "diff --git a/a.ts b/a.ts",
  "--- a/a.ts",
  "+++ b/a.ts",
  "@@ -2,3 +2,4 @@ intro",
  " keep",
  "-old line",
  "+new line",
  "+added",
  " tail",
].join("\n");

const thread = (id: number, path: string, side: "old" | "new", line: number, hunk: string): ReviewThread => ({
  id,
  reviewId: 1,
  path,
  side,
  line,
  diffHunk: hunk,
  resolvedBy: null,
  comments: [],
});

describe("lineInPatch", () => {
  it("zählt alte und neue Zeilen ab dem Kopf des Abschnitts", () => {
    expect(lineInPatch(PATCH, "new", 2)).toBe("keep");
    expect(lineInPatch(PATCH, "old", 3)).toBe("old line");
    expect(lineInPatch(PATCH, "new", 4)).toBe("added");
    expect(lineInPatch(PATCH, "new", 5)).toBe("tail");
    expect(lineInPatch(PATCH, "new", 9)).toBeNull();
  });

  it("nimmt die letzte Zeile des Ausschnitts eines Kommentars", () => {
    expect(lastHunkLine("@@ -1,2 +1,3 @@\n keep\n+added")).toBe("added");
    expect(lastHunkLine("")).toBeNull();
  });
});

describe("placeDrafts", () => {
  it("behält Entwürfe an Zeilen des Diffs und trennt die übrigen ab", () => {
    const files = [{ paths: { old: "a.ts", new: "a.ts" }, patch: PATCH }];
    const { placed, stray } = placeDrafts(files, [
      { id: "in", path: "a.ts", side: "new", line: 4, text: "added", body: "x" },
      { id: "gone", path: "a.ts", side: "new", line: 400, text: "nowhere", body: "y" },
      { id: "other", path: "b.ts", side: "new", line: 4, text: "added", body: "z" },
    ]);
    expect(placed.map((draft) => draft.id)).toEqual(["in"]);
    expect(stray.map((draft) => draft.id)).toEqual(["gone", "other"]);
  });

  it("verschiebt einen Entwurf zur Zeile mit seinem Inhalt und lässt ihn bei fremdem Inhalt zurück", () => {
    const files = [{ paths: { old: "a.ts", new: "a.ts" }, patch: PATCH }];
    const { placed, stray } = placeDrafts(files, [
      // Nach einem Push steht „added“ nicht mehr an Zeile 3, sondern an 4
      { id: "moved", path: "a.ts", side: "new", line: 3, text: "added", body: "x" },
      { id: "changed", path: "a.ts", side: "new", line: 4, text: "was here", body: "y" },
    ]);
    expect(placed.map((draft) => [draft.id, draft.line])).toEqual([["moved", 4]]);
    expect(stray.map((draft) => draft.id)).toEqual(["changed"]);
  });

  it("lässt Entwürfe an einer Datei, deren Patch noch nicht geladen ist, unverändert", () => {
    const draft = { id: "big", path: "big.txt", side: "new" as const, line: 40_000, text: "x", body: "y" };
    const { placed, stray } = placeDrafts([{ paths: { old: "big.txt", new: "big.txt" }, patch: null }], [draft]);
    expect(placed).toEqual([draft]);
    expect(stray).toEqual([]);
  });
});

describe("notesForFile", () => {
  it("sucht die alte Seite einer umbenannten Datei unter dem alten Pfad", () => {
    const notes = notesForFile(
      { old: "old.ts", new: "new.ts" },
      PATCH,
      [],
      [
        { id: "o", path: "old.ts", side: "old", line: 3, text: "t", body: "x" },
        { id: "n", path: "new.ts", side: "new", line: 4, text: "t", body: "y" },
        { id: "w", path: "new.ts", side: "old", line: 3, text: "t", body: "z" },
      ],
    );
    expect(notes.oldFile["3"]?.data.drafts.map((draft) => draft.id)).toEqual(["o"]);
    expect(notes.newFile["4"]?.data.drafts.map((draft) => draft.id)).toEqual(["n"]);
  });

  it("ordnet passende Fäden und Entwürfe der Datei nach Seite und Zeile", () => {
    const notes = notesForFile(
      { old: "a.ts", new: "a.ts" },
      PATCH,
      [
        thread(1, "a.ts", "new", 4, "@@ -1 +1 @@\n+added"),
        thread(2, "a.ts", "old", 3, "@@ -1 +1 @@\n-old line"),
        thread(3, "b.ts", "new", 4, "@@ -1 +1 @@\n+added"),
        // Die Zeile hat sich seitdem geändert: steht nur in der Unterhaltung
        thread(4, "a.ts", "new", 4, "@@ -1 +1 @@\n+something else"),
      ],
      [{ id: "d", path: "a.ts", side: "new", line: 4, text: "t", body: "x" }],
    );
    expect(Object.keys(notes.newFile)).toEqual(["4"]);
    expect(notes.newFile["4"]?.data.threads.map((item) => item.id)).toEqual([1]);
    expect(notes.newFile["4"]?.data.drafts).toHaveLength(1);
    expect(notes.oldFile["3"]?.data.threads.map((item) => item.id)).toEqual([2]);
  });
});

describe("parseDrafts", () => {
  it("lässt Unpassendes weg", () => {
    expect(parseDrafts(null)).toEqual([]);
    expect(parseDrafts("kaputt")).toEqual([]);
    expect(
      parseDrafts(
        JSON.stringify([
          { id: "1", path: "a", side: "new", line: 2, text: "t", body: "ok" },
          { id: "2", path: "a", side: "both", line: 2, body: "x" },
          { id: "3", path: "a", side: "old", line: 0, body: "x" },
        ]),
      ).map((draft) => draft.id),
    ).toEqual(["1"]);
  });
});

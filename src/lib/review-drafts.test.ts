import { describe, expect, it } from "vitest";
import { lastHunkLine, lineInPatch } from "./diff.ts";
import { notesForFile, parseDrafts } from "./review-drafts.ts";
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

describe("notesForFile", () => {
  it("ordnet passende Fäden und Entwürfe der Datei nach Seite und Zeile", () => {
    const notes = notesForFile(
      "a.ts",
      PATCH,
      [
        thread(1, "a.ts", "new", 4, "@@ -1 +1 @@\n+added"),
        thread(2, "a.ts", "old", 3, "@@ -1 +1 @@\n-old line"),
        thread(3, "b.ts", "new", 4, "@@ -1 +1 @@\n+added"),
        // Die Zeile hat sich seitdem geändert: steht nur in der Unterhaltung
        thread(4, "a.ts", "new", 4, "@@ -1 +1 @@\n+something else"),
      ],
      [{ id: "d", path: "a.ts", side: "new", line: 4, body: "x" }],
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
          { id: "1", path: "a", side: "new", line: 2, body: "ok" },
          { id: "2", path: "a", side: "both", line: 2, body: "x" },
          { id: "3", path: "a", side: "old", line: 0, body: "x" },
        ]),
      ).map((draft) => draft.id),
    ).toEqual(["1"]);
  });
});

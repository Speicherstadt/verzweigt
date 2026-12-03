import { describe, expect, it } from "vitest";
import { patchHead, pickFilePatch, readCapped } from "./patch.ts";

const PATCH = [
  "diff --git a/a.ts b/a.ts",
  "--- a/a.ts",
  "+++ b/a.ts",
  "@@ -1,3 +1,4 @@ function a()",
  " one",
  "-two",
  "+zwei",
  "+drei",
  " four",
  "@@ -10,2 +11,2 @@",
  "-ten",
  "+zehn",
].join("\n");

async function* linesOf(text: string) {
  yield* text.split("\n");
}

describe("patchHead", () => {
  it("keeps a patch under the limit as it is", () => {
    expect(patchHead(PATCH, 100)).toEqual({ patch: PATCH, shown: 7, total: 7 });
  });

  it("cuts inside a hunk and rewrites its counts", () => {
    const head = patchHead(PATCH, 3);
    expect(head.shown).toBe(3);
    expect(head.total).toBe(7);
    expect(head.patch.split("\n")).toEqual([
      "diff --git a/a.ts b/a.ts",
      "--- a/a.ts",
      "+++ b/a.ts",
      "@@ -1,2 +1,2 @@ function a()",
      " one",
      "-two",
      "+zwei",
    ]);
  });

  it("stops after a whole hunk", () => {
    const head = patchHead(PATCH, 5);
    expect(head.patch.endsWith("@@ -1,3 +1,4 @@ function a()\n one\n-two\n+zwei\n+drei\n four")).toBe(true);
  });

  it("shows the first thousand lines of a file with 50,000", () => {
    const body = Array.from({ length: 50_000 }, (_, i) => `+line ${i}`);
    const head = patchHead(["diff --git a/b b/b", "@@ -0,0 +1,50000 @@", ...body].join("\n"), 1000);
    expect(head).toMatchObject({ shown: 1000, total: 50_000 });
    expect(head.patch.split("\n")[1]).toBe("@@ -0,0 +1,1000 @@");
    expect(head.patch.endsWith("+line 999")).toBe(true);
  });
});

describe("readCapped", () => {
  it("reads up to the limit and gives up beyond it", async () => {
    expect(await readCapped(linesOf("a\nb"), 10)).toBe("a\nb");
    expect(await readCapped(linesOf("aaaa\nbbbb\ncccc"), 10)).toBeNull();
  });
});

describe("pickFilePatch", () => {
  const DIFF = [
    PATCH,
    "diff --git a/logo.png b/logo.png",
    "Binary files a/logo.png and b/logo.png differ",
    "diff --git a/x.txt b/y.txt",
    "rename from x.txt",
    "rename to y.txt",
    "diff --git a/c.ts b/c.ts",
    "@@ -1 +1 @@",
    "-c",
    "+C",
    "",
  ].join("\n");

  it("returns the patch of one file by its new name", async () => {
    expect(await pickFilePatch(linesOf(DIFF), "a.ts", 1000)).toBe(PATCH);
    expect(await pickFilePatch(linesOf(DIFF), "c.ts", 1000)).toBe("diff --git a/c.ts b/c.ts\n@@ -1 +1 @@\n-c\n+C");
  });

  it("finds files without hunks", async () => {
    expect(await pickFilePatch(linesOf(DIFF), "logo.png", 1000)).toBe(
      "diff --git a/logo.png b/logo.png\nBinary files a/logo.png and b/logo.png differ",
    );
    expect(await pickFilePatch(linesOf(DIFF), "y.txt", 1000)).toContain("rename to y.txt");
  });

  it("stops reading once the file is over", async () => {
    let read = 0;
    async function* counted() {
      for (const line of DIFF.split("\n")) {
        read++;
        yield line;
      }
    }
    await pickFilePatch(counted(), "a.ts", 1000);
    expect(read).toBe(PATCH.split("\n").length + 1);
  });

  it("returns null for a missing file or a patch over the limit", async () => {
    expect(await pickFilePatch(linesOf(DIFF), "missing.ts", 1000)).toBeNull();
    expect(await pickFilePatch(linesOf(DIFF), "a.ts", 50)).toBeNull();
  });
});

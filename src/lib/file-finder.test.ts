import { describe, expect, it } from "vitest";
import { matchFiles } from "./file-finder.ts";

const paths = ["README.md", "src/main.ts", "src/lib/math.ts", "docs/maintenance.md", "src/foo/bar.ts"];

describe("matchFiles", () => {
  it("lists the first paths without a query", () => {
    expect(matchFiles(paths, "  ", 2)).toEqual({ items: ["README.md", "src/main.ts"], total: 5 });
  });

  it("ranks file names before paths before characters in order", () => {
    expect(matchFiles(paths, "ma", 10).items).toEqual(["src/main.ts", "src/lib/math.ts", "docs/maintenance.md"]);
    expect(matchFiles(paths, "c/m", 10).items).toEqual(["src/main.ts", "src/lib/math.ts", "docs/maintenance.md"]);
  });

  it("finds characters in order, ignoring case and spaces", () => {
    expect(matchFiles(paths, "F B ts", 10).items).toEqual(["src/foo/bar.ts"]);
    expect(matchFiles(paths, "zzz", 10)).toEqual({ items: [], total: 0 });
  });

  it("counts every hit but returns at most the limit", () => {
    expect(matchFiles(paths, "s", 2)).toEqual({ items: ["src/main.ts", "src/foo/bar.ts"], total: 4 });
  });
});

import { describe, expect, it } from "vitest";
import { blobPaths, remainingPages } from "./file-index.ts";

describe("remainingPages", () => {
  it("loads nothing more for a single page", () => {
    expect(remainingPages(0)).toEqual([]);
    expect(remainingPages(1000)).toEqual([]);
  });

  it("loads every further page up to the limit", () => {
    expect(remainingPages(1001)).toEqual([2]);
    expect(remainingPages(2500, 1000, 10)).toEqual([2, 3]);
    expect(remainingPages(25_000, 1000, 10)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});

describe("blobPaths", () => {
  it("keeps files and drops folders and submodules", () => {
    expect(
      blobPaths([
        { path: "src", type: "tree" },
        { path: "src/main.ts", type: "blob" },
        { path: "vendor/lib", type: "commit" },
        { type: "blob" },
      ]),
    ).toEqual(["src/main.ts"]);
  });
});

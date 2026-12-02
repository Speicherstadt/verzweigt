import { describe, expect, it } from "vitest";
import {
  breadcrumbs,
  encodePath,
  formatLineRange,
  hasDotSegment,
  joinSplat,
  looksLikeSha,
  parentPath,
  parseLineRange,
  refCandidates,
  selectLine,
  splitSplat,
} from "./paths.ts";

describe("refCandidates", () => {
  it("tries the shortest ref first", () => {
    expect(refCandidates("feature/login/src/a.ts")).toEqual([
      { ref: "feature", path: "login/src/a.ts" },
      { ref: "feature/login", path: "src/a.ts" },
      { ref: "feature/login/src", path: "a.ts" },
      { ref: "feature/login/src/a.ts", path: "" },
    ]);
  });

  it("gives one candidate for a bare ref and none for an empty splat", () => {
    expect(refCandidates("main")).toEqual([{ ref: "main", path: "" }]);
    expect(refCandidates("")).toEqual([]);
    expect(refCandidates(undefined)).toEqual([]);
  });

  it("ignores empty segments", () => {
    expect(refCandidates("main//docs/")).toEqual([
      { ref: "main", path: "docs" },
      { ref: "main/docs", path: "" },
    ]);
  });
});

describe("paths", () => {
  it("splits, joins and walks up", () => {
    expect(splitSplat("/a//b/")).toEqual(["a", "b"]);
    expect(joinSplat("feature/x", "/src/a.ts")).toBe("feature/x/src/a.ts");
    expect(joinSplat("main")).toBe("main");
    expect(parentPath("src/lib/a.ts")).toBe("src/lib");
    expect(parentPath("a.ts")).toBe("");
  });

  it("builds breadcrumbs", () => {
    expect(breadcrumbs("src/lib/a.ts")).toEqual([
      { name: "src", path: "src" },
      { name: "lib", path: "src/lib" },
      { name: "a.ts", path: "src/lib/a.ts" },
    ]);
  });

  it("encodes segments but keeps slashes", () => {
    expect(encodePath("docs/a b/ä#1.md")).toBe("docs/a%20b/%C3%A4%231.md");
  });

  it("recognises commit shas", () => {
    expect(looksLikeSha("a0959c6")).toBe(true);
    expect(looksLikeSha("0123456789abcdef0123456789abcdef01234567")).toBe(true);
    expect(looksLikeSha("main")).toBe(false);
    expect(looksLikeSha("abc")).toBe(false);
  });
});

describe("line ranges", () => {
  it("parses single lines and ranges", () => {
    expect(parseLineRange("#L10")).toEqual({ start: 10, end: 10 });
    expect(parseLineRange("#L10-L20")).toEqual({ start: 10, end: 20 });
    expect(parseLineRange("L20-L10")).toEqual({ start: 10, end: 20 });
    expect(parseLineRange("#L3-5")).toEqual({ start: 3, end: 5 });
  });

  it("rejects anything else", () => {
    expect(parseLineRange("")).toBeUndefined();
    expect(parseLineRange("#L0")).toBeUndefined();
    expect(parseLineRange("#readme")).toBeUndefined();
    expect(parseLineRange("#L1-")).toBeUndefined();
  });

  it("formats and extends selections", () => {
    expect(formatLineRange({ start: 4, end: 4 })).toBe("#L4");
    expect(formatLineRange({ start: 4, end: 9 })).toBe("#L4-L9");
    expect(selectLine(undefined, 7, true)).toEqual({ start: 7, end: 7 });
    expect(selectLine({ start: 7, end: 7 }, 3, true)).toEqual({ start: 3, end: 7 });
    expect(selectLine({ start: 3, end: 7 }, 12, false)).toEqual({ start: 12, end: 12 });
  });
});

describe("hasDotSegment", () => {
  it("finds . and .. segments, also encoded", () => {
    expect(hasDotSegment("/repos/a/b/raw/../../version")).toBe(true);
    expect(hasDotSegment("/repos/a/b/raw/./x")).toBe(true);
    expect(hasDotSegment("/repos/a/b/raw/%2E%2e/x")).toBe(true);
    expect(hasDotSegment("/repos/a/b/raw/.github/a..b/...")).toBe(false);
  });
});

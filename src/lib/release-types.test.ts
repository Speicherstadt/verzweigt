import { describe, expect, it } from "vitest";
import { isValidTagName, releaseAssetPath, releaseUploadPath } from "./release-types.ts";

describe("isValidTagName", () => {
  it("accepts what git accepts", () => {
    for (const name of ["v1.0.0", "release/2026-12", "v1.0.0-rc.1", "ä-tag", "a@b"])
      expect(isValidTagName(name)).toBe(true);
  });

  it("rejects what git check-ref-format rejects", () => {
    for (const name of [
      "",
      "@",
      "with space",
      "a..b",
      "a~1",
      "a^",
      "a:b",
      "a?",
      "a*",
      "a[b",
      "a\\b",
      "a@{1}",
      "end.",
      "/lead",
      "trail/",
      "a//b",
      ".hidden",
      "a/.hidden",
      "x.lock",
      "a/x.lock/b",
      "tab\there",
      "x".repeat(256),
    ])
      expect(isValidTagName(name), name).toBe(false);
  });
});

describe("release paths", () => {
  it("encode owner, repo and the file name", () => {
    expect(releaseAssetPath("acme", "my app", 3, 9)).toBe("/acme/my%20app/releases/3/assets/9");
    expect(releaseUploadPath("acme", "app", 3, "a b&c.txt")).toBe("/acme/app/releases/3/upload?name=a%20b%26c.txt");
  });
});

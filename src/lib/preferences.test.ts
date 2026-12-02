import { describe, expect, it } from "vitest";
import { parseMode, pushRecent } from "./preferences.ts";

describe("preferences", () => {
  it("falls back to system for unknown modes", () => {
    expect(parseMode("dark")).toBe("dark");
    expect(parseMode("purple")).toBe("system");
    expect(parseMode(undefined)).toBe("system");
  });

  it("keeps recent repos unique, newest first, at most six", () => {
    expect(pushRecent(["a/b", "c/d"], "c/d")).toEqual(["c/d", "a/b"]);
    expect(pushRecent(["1", "2", "3", "4", "5", "6"], "7")).toEqual(["7", "1", "2", "3", "4", "5"]);
  });
});

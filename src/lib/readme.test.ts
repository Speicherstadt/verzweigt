import { describe, expect, it } from "vitest";
import { pickReadme } from "./readme.ts";

describe("pickReadme", () => {
  it("prefers Markdown and ignores other files", () => {
    expect(pickReadme(["README.txt", "readme.md", "src"])).toBe("readme.md");
    expect(pickReadme(["README", "LICENSE"])).toBe("README");
    expect(pickReadme(["READMEFIRST.md", "docs"])).toBeUndefined();
  });
});

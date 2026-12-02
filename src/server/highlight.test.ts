import { describe, expect, it } from "vitest";
import { highlightLines, isBinary, languageFor, plainLines, splitLines } from "./highlight.ts";

describe("languageFor", () => {
  it("maps names and extensions to Shiki languages", () => {
    expect(languageFor("src/main.ts")).toBe("typescript");
    expect(languageFor("App.tsx")).toBe("tsx");
    expect(languageFor("deploy/compose.yml")).toBe("yaml");
    expect(languageFor("Containerfile")).toBe("docker");
    expect(languageFor("Makefile")).toBe("make");
    expect(languageFor("main.rs")).toBe("rust");
    expect(languageFor("README.md")).toBe("markdown");
    expect(languageFor("notes.unknownext")).toBe("text");
    expect(languageFor("LICENSE")).toBe("text");
  });
});

describe("isBinary", () => {
  it("detects a null byte", () => {
    expect(isBinary(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]))).toBe(true);
    expect(isBinary(new TextEncoder().encode("plain text\n"))).toBe(false);
  });
});

describe("lines", () => {
  it("splits without a trailing empty line and escapes HTML", () => {
    expect(splitLines("a\nb\n")).toEqual(["a", "b"]);
    expect(splitLines("a\r\nb")).toEqual(["a", "b"]);
    expect(splitLines("")).toEqual([""]);
    expect(plainLines('<a href="x">&</a>')).toEqual(["&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;"]);
  });

  it("highlights with both themes as CSS variables, one entry per line", async () => {
    const lines = await highlightLines("const a = 1;\nconst b = '<b>';\n", "typescript");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("--shiki-light:");
    expect(lines[0]).toContain("--shiki-dark:");
    expect(lines[1]).toContain("&lt;b&gt;");
    expect(lines.join("")).not.toContain("<b>");
  });
});

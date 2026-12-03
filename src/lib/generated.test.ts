import { describe, expect, it } from "vitest";
import { globToRegExp, isGenerated, isGeneratedName, parseGitattributes } from "./generated.ts";

describe("isGeneratedName", () => {
  it("knows lockfiles and generated paths from go-enry", () => {
    expect(isGeneratedName("package-lock.json")).toBe(true);
    expect(isGeneratedName("web/package-lock.json")).toBe(true);
    expect(isGeneratedName("Cargo.lock")).toBe(true);
    expect(isGeneratedName("pnpm-lock.yaml")).toBe(true);
    expect(isGeneratedName("flake.lock")).toBe(true);
    expect(isGeneratedName("src/__generated__/schema.ts")).toBe(true);
    expect(isGeneratedName("App/Form.Designer.cs")).toBe(true);
    expect(isGeneratedName("Main.NIB")).toBe(true);
  });

  it("leaves ordinary files alone, as Forgejo does with yarn.lock and bun.lock", () => {
    expect(isGeneratedName("src/main.ts")).toBe(false);
    expect(isGeneratedName("package.json")).toBe(false);
    expect(isGeneratedName("yarn.lock")).toBe(false);
    expect(isGeneratedName("bun.lock")).toBe(false);
  });
});

describe("globToRegExp", () => {
  const matches = (glob: string, path: string) => globToRegExp(glob).test(path);

  it("matches a pattern without slash against the name at any depth", () => {
    expect(matches("*.gen.ts", "a.gen.ts")).toBe(true);
    expect(matches("*.gen.ts", "src/deep/a.gen.ts")).toBe(true);
    expect(matches("*.gen.ts", "a.gen.tsx")).toBe(false);
    expect(matches("schema.json", "api/schema.json")).toBe(true);
  });

  it("anchors a pattern with a slash at the root", () => {
    expect(matches("/dist/*.js", "dist/a.js")).toBe(true);
    expect(matches("dist/*.js", "dist/a.js")).toBe(true);
    expect(matches("dist/*.js", "web/dist/a.js")).toBe(false);
    expect(matches("dist/*.js", "dist/sub/a.js")).toBe(false);
  });

  it("supports **, ? and character classes", () => {
    expect(matches("gen/**", "gen/a/b.ts")).toBe(true);
    expect(matches("**/gen/*.ts", "x/y/gen/a.ts")).toBe(true);
    expect(matches("**/gen/*.ts", "gen/a.ts")).toBe(true);
    expect(matches("a/**/b.ts", "a/b.ts")).toBe(true);
    expect(matches("a/**/b.ts", "a/x/y/b.ts")).toBe(true);
    expect(matches("file?.txt", "file1.txt")).toBe(true);
    expect(matches("file[0-9].txt", "file7.txt")).toBe(true);
    expect(matches("file[!0-9].txt", "file7.txt")).toBe(false);
  });

  it("does not let a directory pattern match the files inside", () => {
    expect(matches("gen/", "gen/a.ts")).toBe(false);
  });
});

describe("isGenerated", () => {
  const rules = parseGitattributes(
    [
      "# Erzeugt",
      "*.pb.go linguist-generated",
      "gen/** linguist-generated=true",
      "gen/keep.ts -linguist-generated",
      "package-lock.json linguist-generated=false",
      "*.snap !linguist-generated",
      "*.txt text eol=lf",
      "[attr]gen linguist-generated",
    ].join("\n"),
  );

  it("reads only lines that set linguist-generated", () => {
    expect(rules).toHaveLength(5);
  });

  it("follows .gitattributes first, the last matching line wins", () => {
    expect(isGenerated("api/user.pb.go", rules)).toBe(true);
    expect(isGenerated("gen/client.ts", rules)).toBe(true);
    expect(isGenerated("gen/keep.ts", rules)).toBe(false);
    expect(isGenerated("package-lock.json", rules)).toBe(false);
  });

  it("falls back to the name when the attribute is unspecified or absent", () => {
    expect(isGenerated("src/main.ts", rules)).toBe(false);
    expect(isGenerated("web/package-lock.json", [])).toBe(true);
    expect(isGenerated("node_modules/x/index.snap", rules)).toBe(true);
  });
});

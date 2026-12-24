import { bundledLanguagesInfo } from "shiki";
import { describe, expect, it } from "vitest";
import { MAX_LANGUAGES, THEMES, withHighlighter } from "./highlighter.ts";

const tokens = (lang: string, code: string) =>
  withHighlighter(lang, async (shiki) => shiki.codeToTokens(code, { lang: lang as never, themes: THEMES }).tokens);

describe("withHighlighter", () => {
  it("behält nicht jede Sprache, die einmal vorkam", async () => {
    const seen: Set<unknown> = new Set();
    for (const { id } of bundledLanguagesInfo.slice(0, 90))
      await withHighlighter(id, async (shiki) => {
        seen.add(shiki);
      });
    const loaded = await withHighlighter("json", async (shiki) => new Set(shiki.getLoadedLanguages()).size);
    expect(seen.size).toBeGreaterThan(1);
    // Die letzte Sprache darf mit ihren eingebetteten darüber hinausgehen
    expect(loaded).toBeLessThan(MAX_LANGUAGES * 2);
  });

  it("gibt einen Highlighter erst frei, wenn ihn niemand mehr benutzt", async () => {
    const gate = Promise.withResolvers<void>();
    const old: { shiki?: { getLoadedLanguages: () => string[] } } = {};
    const slow = withHighlighter("typescript", async (shiki) => {
      old.shiki = shiki;
      await gate.promise;
      return shiki.codeToTokens("const a = 1;", { lang: "typescript", themes: THEMES }).tokens;
    });
    for (const { id } of bundledLanguagesInfo.slice(90, 180)) await tokens(id, "x");
    gate.resolve();
    expect((await slow)[0]?.length).toBeGreaterThan(1);
    expect(() => old.shiki?.getLoadedLanguages()).toThrow();
  });

  it("färbt gleichzeitig in vielen Sprachen", async () => {
    const languages = bundledLanguagesInfo.slice(0, 80).map(({ id }) => id);
    const all = await Promise.all(languages.map((id) => tokens(id, "x")));
    expect(all.every((lines) => lines.length === 1)).toBe(true);
  }, 20_000);
});

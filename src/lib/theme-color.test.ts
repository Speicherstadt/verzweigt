import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { THEME_BAR, themeColorMeta } from "./theme-color.ts";

describe("themeColorMeta", () => {
  test("wie das System: hell und dunkel über media", () => {
    expect(themeColorMeta("neutral", "system")).toEqual([
      { name: "theme-color", content: "#fafafa", media: "(prefers-color-scheme: light)" },
      { name: "theme-color", content: "#0f0f11", media: "(prefers-color-scheme: dark)" },
    ]);
  });

  test("fester Modus: nur dessen Farbe", () => {
    expect(themeColorMeta("speicherstadt", "dark")).toEqual([{ name: "theme-color", content: "#0c1119" }]);
    expect(themeColorMeta("speicherstadt", "light")).toEqual([{ name: "theme-color", content: "#f1ebe1" }]);
  });

  test.each(Object.entries(THEME_BAR))("Werte von %s stimmen mit --sidebar im Theme überein", (theme, colors) => {
    const css = readFileSync(new URL(`../styles/themes/${theme}.css`, import.meta.url), "utf8");
    expect(css).toContain(`--sidebar: light-dark(${colors.light}, ${colors.dark});`);
  });
});

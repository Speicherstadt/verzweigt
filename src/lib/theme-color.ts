import type { Mode } from "./preferences.ts";
import type { AppInfo } from "./types.ts";

/**
 * Farbe der Browserleiste auf dem Telefon (`<meta name="theme-color">`): `--sidebar` des Themes, die Fläche der
 * Kopfzeile unter `md`. Meta-Tags kennen keine CSS-Variablen, deshalb stehen die Werte hier noch einmal;
 * theme-color.test.ts vergleicht sie mit `src/styles/themes/`.
 */
export const THEME_BAR: Record<AppInfo["theme"], { light: string; dark: string }> = {
  neutral: { light: "#fafafa", dark: "#0f0f11" },
  speicherstadt: { light: "#f1ebe1", dark: "#0c1119" },
};

/** Meta-Tags für theme-color: bei „wie das System“ je Modus über `media`, sonst nur der gewählte */
export function themeColorMeta(
  theme: AppInfo["theme"],
  mode: Mode,
): { name: string; content: string; media?: string }[] {
  const colors = THEME_BAR[theme];
  if (mode !== "system") return [{ name: "theme-color", content: colors[mode] }];
  return [
    { name: "theme-color", content: colors.light, media: "(prefers-color-scheme: light)" },
    { name: "theme-color", content: colors.dark, media: "(prefers-color-scheme: dark)" },
  ];
}

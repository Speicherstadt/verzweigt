import { type BundledLanguage, bundledLanguagesInfo, createHighlighter, type Highlighter } from "shiki";

/**
 * Syntax-Highlighting mit Shiki, nur auf dem Server (ARCHITECTURE.md, Rendering). Der Browser bekommt je Zeile
 * fertiges HTML mit den Farben beider Themes als CSS-Variablen (--shiki-light, --shiki-dark); styles.css wählt.
 */

/** Ab dieser Größe oder Zeilenzahl wird nicht hervorgehoben, sondern Download angeboten */
export const HIGHLIGHT_MAX_BYTES = 512 * 1024;
export const HIGHLIGHT_MAX_LINES = 10_000;

// Die „default“-Varianten, weil Kommentare in github-dark auf dunklem Grund unter 4,5:1 Kontrast liegen
const THEMES = { light: "github-light-default", dark: "github-dark-default" } as const;

/** Dateinamen ohne Endung, die Shiki unter anderem Namen kennt */
const BY_NAME: Record<string, string> = {
  dockerfile: "docker",
  containerfile: "docker",
  makefile: "make",
  "cmakelists.txt": "cmake",
  justfile: "just",
  ".gitignore": "ini",
  ".editorconfig": "ini",
  ".env": "dotenv",
  "go.mod": "go",
  "cargo.lock": "toml",
};

/** Endungen, die in bundledLanguagesInfo weder als id noch als Alias stehen */
const BY_EXTENSION: Record<string, string> = {
  mjs: "javascript",
  cjs: "javascript",
  mts: "typescript",
  cts: "typescript",
  yml: "yaml",
  htm: "html",
  md: "markdown",
  rs: "rust",
  py: "python",
  rb: "ruby",
  kt: "kotlin",
  sh: "shellscript",
  bash: "shellscript",
  zsh: "shellscript",
  h: "c",
  hpp: "cpp",
  cc: "cpp",
  cs: "csharp",
  jsonc: "jsonc",
  conf: "ini",
  container: "ini",
  service: "ini",
  svg: "xml",
  lock: "json",
};

const LANGUAGE_IDS = new Map<string, string>();
for (const info of bundledLanguagesInfo) {
  LANGUAGE_IDS.set(info.id, info.id);
  for (const alias of info.aliases ?? []) LANGUAGE_IDS.set(alias, info.id);
}

/** Sprache für einen Dateinamen, "text" wenn unbekannt */
export function languageFor(fileName: string): string {
  const name = fileName.split("/").pop()?.toLowerCase() ?? "";
  if (BY_NAME[name]) return BY_NAME[name];
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : "";
  const candidate = BY_EXTENSION[extension] ?? extension;
  return LANGUAGE_IDS.get(candidate) ?? "text";
}

/** Binär, wenn in den ersten 8000 Bytes ein Nullbyte steht (wie git, buffer_is_binary) */
export function isBinary(bytes: Uint8Array): boolean {
  const length = Math.min(bytes.length, 8000);
  for (let index = 0; index < length; index++) if (bytes[index] === 0) return true;
  return false;
}

let highlighter: Promise<Highlighter> | undefined;

function getHighlighter(): Promise<Highlighter> {
  highlighter ??= createHighlighter({ themes: Object.values(THEMES), langs: [] });
  return highlighter;
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Zeilen als HTML ohne Farben, für Text und Sprachen, die Shiki nicht laden kann */
export function plainLines(code: string): string[] {
  return splitLines(code).map(escapeHtml);
}

/** Zerlegt in Zeilen; ein abschließender Zeilenumbruch ergibt keine leere letzte Zeile */
export function splitLines(code: string): string[] {
  const lines = code.split(/\r?\n/);
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** Hebt Code hervor und gibt eine HTML-Zeichenkette je Zeile zurück */
export async function highlightLines(code: string, language: string): Promise<string[]> {
  if (language === "text") return plainLines(code);
  try {
    const shiki = await getHighlighter();
    if (!shiki.getLoadedLanguages().includes(language)) await shiki.loadLanguage(language as never);
    const { tokens } = shiki.codeToTokens(code, {
      lang: language as BundledLanguage,
      themes: THEMES,
      defaultColor: false,
    });
    const lines = tokens.map((line) =>
      line
        .map((token) => {
          const style = Object.entries(token.htmlStyle ?? {})
            .map(([key, value]) => `${key}:${value}`)
            .join(";");
          return style
            ? `<span style="${escapeHtml(style)}">${escapeHtml(token.content)}</span>`
            : escapeHtml(token.content);
        })
        .join(""),
    );
    if (lines.length > 1 && lines[lines.length - 1] === "" && code.endsWith("\n")) lines.pop();
    return lines;
  } catch (error) {
    console.error(`Highlighting failed for ${language}:`, error instanceof Error ? error.message : error);
    return plainLines(code);
  }
}

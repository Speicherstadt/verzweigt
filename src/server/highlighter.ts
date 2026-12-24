import { createHighlighter, type Highlighter } from "shiki";

/**
 * Der gemeinsame Shiki-Highlighter. Shiki behält jede geladene Sprache samt ihren Regeln, zusammen über 600 MB, und
 * gibt sie nur mit dem ganzen Highlighter frei (`dispose`). Kommt eine Sprache über MAX_LANGUAGES dazu, beginnt deshalb
 * ein neuer; den alten gibt frei, wer ihn als Letzter benutzt.
 */

// Die „default“-Varianten, weil Kommentare in github-dark auf dunklem Grund unter 4,5:1 Kontrast liegen
export const THEMES = { light: "github-light-default", dark: "github-dark-default" } as const;

/** Mit Alias-Namen und eingebetteten Sprachen gezählt */
export const MAX_LANGUAGES = 40;

type Shared = { shiki: Promise<Highlighter>; users: number };

const slot: { current?: Shared } = {};

const create = (): Shared => ({
  shiki: createHighlighter({ themes: Object.values(THEMES), langs: [] }),
  users: 0,
});

async function release(shared: Shared) {
  shared.users -= 1;
  if (shared.users === 0 && slot.current !== shared) (await shared.shiki).dispose();
}

/** Führt `run` mit einem Highlighter aus, der die Sprache kennt; danach darf er freigegeben werden */
export async function withHighlighter<T>(language: string, run: (shiki: Highlighter) => Promise<T>): Promise<T> {
  slot.current ??= create();
  const shared = slot.current;
  shared.users += 1;
  try {
    const shiki = await shared.shiki;
    const loaded = new Set(shiki.getLoadedLanguages());
    if (loaded.has(language) || loaded.size < MAX_LANGUAGES) {
      if (!loaded.has(language)) await shiki.loadLanguage(language as never);
      return await run(shiki);
    }
    if (slot.current === shared) slot.current = undefined;
  } finally {
    await release(shared);
  }
  return withHighlighter(language, run);
}

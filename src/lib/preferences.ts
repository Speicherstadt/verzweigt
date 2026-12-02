/** Hell, dunkel oder wie das System; als Cookie, damit schon das HTML vom Server stimmt */
export const MODES = ["system", "light", "dark"] as const;
export type Mode = (typeof MODES)[number];
export const MODE_COOKIE = "verzweigt-mode";

export function parseMode(value: string | undefined): Mode {
  return MODES.includes(value as Mode) ? (value as Mode) : "system";
}

/** Speichert die Wahl ein Jahr und setzt sie sofort am <html> */
export function applyMode(mode: Mode): void {
  // biome-ignore lint/suspicious/noDocumentCookie: Cookie Store API fehlt in Firefox und Safari
  document.cookie = `${MODE_COOKIE}=${mode}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.dataset.mode = mode;
}

const RECENT_KEY = "verzweigt-recent";
const RECENT_MAX = 6;

/** Zuletzt angesehene Repos, nur im Browser (localStorage); fehlt der Speicher, bleibt die Liste leer */
export function readRecent(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string").slice(0, RECENT_MAX)
      : [];
  } catch {
    return [];
  }
}

export function pushRecent(list: string[], fullName: string): string[] {
  return [fullName, ...list.filter((item) => item !== fullName)].slice(0, RECENT_MAX);
}

export function rememberRecent(fullName: string): string[] {
  const next = pushRecent(readRecent(), fullName);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // privates Fenster oder voller Speicher: dann eben ohne
  }
  window.dispatchEvent(new Event("verzweigt:recent"));
  return next;
}

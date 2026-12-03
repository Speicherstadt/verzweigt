/**
 * Tastenkürzel aus einer Taste ohne Strg, Alt oder ⌘ (`j`, `t`, `?`): Die Inbox und die Seiten eines Repos nutzen
 * sie, src/components/use-shortcuts.ts hört auf die Tasten. WCAG 2.1.4 (Character Key Shortcuts) verlangt für
 * seitenweite Kürzel aus einem Zeichen, dass man sie abschalten oder umbelegen kann, sonst lösen etwa Diktate sie aus;
 * deshalb lassen sie sich unter „Preferences“ abschalten. Der Schalter liegt nur im Browser (localStorage).
 */

export type KeyInput = { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; ignored: boolean };

/**
 * Die Aktion zur Taste oder null: nichts, solange ein Feld oder Dialog den Fokus hat (`ignored`) oder Strg, Alt oder ⌘
 * gedrückt sind; so bleiben Eingaben und die Kürzel von Browser und Befehlspalette unberührt.
 */
export function shortcutFor<T>(event: KeyInput, actions: Readonly<Record<string, T>>): T | null {
  if (event.ignored || event.ctrlKey || event.metaKey || event.altKey) return null;
  return Object.hasOwn(actions, event.key) ? (actions[event.key] ?? null) : null;
}

const SHORTCUTS_KEY = "verzweigt-shortcuts";

/** An, solange niemand sie abgeschaltet hat; fehlt der Speicher (privates Fenster), bleiben sie an */
export function shortcutsEnabled(): boolean {
  try {
    return localStorage.getItem(SHORTCUTS_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setShortcutsEnabled(enabled: boolean): void {
  try {
    if (enabled) localStorage.removeItem(SHORTCUTS_KEY);
    else localStorage.setItem(SHORTCUTS_KEY, "off");
  } catch {
    // ohne Speicher gilt die Wahl nicht über die Seite hinaus
  }
}

import { useEffect, useRef } from "react";
import { shortcutFor, shortcutsEnabled } from "~/lib/shortcuts.ts";

/** Felder und Dialoge behalten ihre Tasten */
function ignored(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || Boolean(target.closest("input, textarea, select, [role='dialog']"));
}

/**
 * Tastenkürzel aus einer Taste (src/lib/shortcuts.ts), solange die Komponente steht: `{ t: openFinder }`. Die
 * Aktionen dürfen sich bei jedem Rendern ändern, der Listener bleibt derselbe.
 */
export function useShortcuts(actions: Record<string, () => void>) {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { key, ctrlKey, metaKey, altKey } = event;
      const off = ignored(event.target) || !shortcutsEnabled();
      const run = shortcutFor({ key, ctrlKey, metaKey, altKey, ignored: off }, latest.current);
      if (!run) return;
      event.preventDefault();
      run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

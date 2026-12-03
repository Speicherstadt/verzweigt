import { type RefObject, useEffect } from "react";
import { listKey, moveSelection } from "~/lib/inbox.ts";

/** Felder und Dialoge behalten ihre Tasten */
function ignored(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || Boolean(target.closest("input, textarea, select, [role='dialog']"));
}

/**
 * Tastatur für eine Liste: `j`/`k` setzen den Fokus auf den Titel-Link der nächsten oder vorigen Zeile
 * (`data-row-link` in IssueList), `Enter` öffnet ihn wie jeden Link, `o` ruft `external` mit der Zeile, `?` `help`.
 * Die Auswahl ist der echte Fokus, Screenreader und Tab sehen also dasselbe wie die Tastenkürzel.
 */
export function useListKeys(
  root: RefObject<HTMLElement | null>,
  { external, help }: { external: (index: number) => void; help: () => void },
) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { key, ctrlKey, metaKey, altKey } = event;
      const action = listKey({ key, ctrlKey, metaKey, altKey, ignored: ignored(event.target) });
      if (!action || !root.current) return;
      event.preventDefault();
      if (action === "help") return help();
      const links = [...root.current.querySelectorAll<HTMLElement>("[data-row-link]")];
      const current = links.indexOf(document.activeElement as HTMLElement);
      if (action === "external") {
        if (current >= 0) external(current);
        return;
      }
      const next = links[moveSelection(current, action === "next" ? 1 : -1, links.length)];
      next?.focus();
      next?.scrollIntoView({ block: "nearest" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [root, external, help]);
}

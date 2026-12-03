import type { RefObject } from "react";
import { moveSelection } from "~/lib/inbox.ts";
import { useShortcuts } from "./use-shortcuts.ts";

/**
 * Tastatur für eine Liste: `j`/`k` setzen den Fokus auf den Titel-Link der nächsten oder vorigen Zeile
 * (`data-row-link` in IssueList), `Enter` öffnet ihn wie jeden Link, `o` ruft `external` mit der Zeile, `?` `help`.
 * Die Auswahl ist der echte Fokus, Screenreader und Tab sehen also dasselbe wie die Tastenkürzel.
 */
export function useListKeys(
  root: RefObject<HTMLElement | null>,
  { external, help }: { external: (index: number) => void; help: () => void },
) {
  const links = () => [...(root.current?.querySelectorAll<HTMLElement>("[data-row-link]") ?? [])];
  const current = () => links().indexOf(document.activeElement as HTMLElement);
  const move = (delta: 1 | -1) => () => {
    const all = links();
    const next = all[moveSelection(current(), delta, all.length)];
    next?.focus();
    next?.scrollIntoView({ block: "nearest" });
  };
  useShortcuts({
    j: move(1),
    k: move(-1),
    o: () => {
      const index = current();
      if (index >= 0) external(index);
    },
    "?": help,
  });
}

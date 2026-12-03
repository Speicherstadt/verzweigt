/**
 * Inbox der Pull Requests über alle Repos (/pulls): welche Suche eine Gruppe ist, welche Besitzer zur Auswahl stehen
 * und welche Taste was tut. Die Suche ist GET /repos/issues/search mit `type=pulls` (SearchIssues in
 * routers/api/v1/repo/issue.go): `review_requested` und `created` wirken nur angemeldet, `owner` begrenzt auf die
 * Repos einer Person oder Organisation.
 */

export const INBOX_GROUPS = ["review", "created", "all"] as const;

export type InboxGroup = (typeof INBOX_GROUPS)[number];

/** Der Schalter der Suche je Gruppe; „alle“ sucht in allen Repos, die die Person sehen darf */
export function groupFlags(group: InboxGroup): { review_requested?: true; created?: true } {
  if (group === "review") return { review_requested: true };
  if (group === "created") return { created: true };
  return {};
}

/** Besitzer zur Auswahl: die eigene Person, ihre Organisationen, die Besitzer der geladenen Zeilen und der gewählte */
export function ownerChoices(viewer: string, orgs: string[], rows: string[], current: string): string[] {
  const others = [...new Set([...orgs, ...rows, current])].filter((owner) => owner && owner !== viewer);
  return [viewer, ...others.sort((a, b) => a.localeCompare(b))];
}

export type ListKey = "next" | "previous" | "external" | "help";

/**
 * Taste → Aktion der Liste. Nichts, solange ein Feld oder Dialog den Fokus hat (`ignored`) oder Strg, Alt oder ⌘
 * gedrückt sind; so bleiben Eingaben und die Kürzel von Browser und Befehlspalette unberührt. `Enter` öffnet den
 * fokussierten Link selbst.
 */
export function listKey(event: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  ignored: boolean;
}): ListKey | null {
  if (event.ignored || event.ctrlKey || event.metaKey || event.altKey) return null;
  switch (event.key) {
    case "j":
      return "next";
    case "k":
      return "previous";
    case "o":
      return "external";
    case "?":
      return "help";
    default:
      return null;
  }
}

/** Nächste Zeile; ohne Auswahl (-1) beginnt `j` oben und `k` unten, an den Enden bleibt die Auswahl stehen */
export function moveSelection(current: number, delta: 1 | -1, length: number): number {
  if (length === 0) return -1;
  if (current < 0) return delta > 0 ? 0 : length - 1;
  return Math.min(length - 1, Math.max(0, current + delta));
}

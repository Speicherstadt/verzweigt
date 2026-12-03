/**
 * Treffer der Dateisuche (`t`): zuerst Pfade, deren Dateiname die Eingabe enthält, dann solche, deren Pfad sie
 * enthält, zuletzt solche, die ihre Zeichen in derselben Reihenfolge enthalten (`fbts` findet `src/foo/bar.ts`). Ohne
 * Groß- und Kleinschreibung, innerhalb einer Stufe kürzere Pfade zuerst. Gezeigt werden höchstens `limit`.
 */

/** So viele Einträge (Dateien und Ordner) lädt die Suche höchstens; src/server/file-index.ts */
export const FILE_INDEX_LIMIT = 10_000;

const NO_MATCH = 3;

function inOrder(path: string, query: string): boolean {
  let at = 0;
  for (const char of path) {
    if (char === query[at]) at += 1;
    if (at === query.length) return true;
  }
  return false;
}

function rank(path: string, query: string): number {
  const lower = path.toLowerCase();
  if (lower.slice(lower.lastIndexOf("/") + 1).includes(query)) return 0;
  if (lower.includes(query)) return 1;
  return inOrder(lower, query) ? 2 : NO_MATCH;
}

export function matchFiles(paths: string[], query: string, limit: number): { items: string[]; total: number } {
  const needle = query.trim().toLowerCase().replaceAll(" ", "");
  if (!needle) return { items: paths.slice(0, limit), total: paths.length };
  const hits = paths
    .map((path) => ({ path, rank: rank(path, needle) }))
    .filter((hit) => hit.rank < NO_MATCH)
    .sort((a, b) => a.rank - b.rank || a.path.length - b.path.length || a.path.localeCompare(b.path));
  return { items: hits.slice(0, limit).map((hit) => hit.path), total: hits.length };
}

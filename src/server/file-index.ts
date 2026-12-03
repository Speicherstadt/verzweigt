import { FILE_INDEX_LIMIT } from "../lib/file-finder.ts";
import type { FileIndex } from "../lib/types.ts";
import { call, forgejo } from "./forgejo/client.ts";
import type { Result } from "./forgejo/errors.ts";
import { findRef, repoPath } from "./refs.ts";

/**
 * Alle Dateipfade eines Refs für die Dateisuche (`t`), aus GET /repos/{owner}/{repo}/git/trees/{sha}?recursive=true.
 * Forgejo gibt höchstens DefaultGitTreesPerPage (1000, modules/setting/api.go) Einträge je Seite und setzt
 * `truncated`, sobald es mehr als eine Seite gibt, auch auf der letzten (GetTreeBySHA in
 * services/repository/files/tree.go); maßgeblich ist deshalb `total_count`. Ordner zählen mit. Mehr als
 * FILE_INDEX_LIMIT Einträge lädt die Suche nicht, sie zeigt dann einen Hinweis.
 */

export const TREE_PAGE_SIZE = 1000;
export const TREE_MAX_PAGES = FILE_INDEX_LIMIT / TREE_PAGE_SIZE;

/** Die Seiten nach der ersten, die zu laden sind */
export function remainingPages(total: number, pageSize = TREE_PAGE_SIZE, maxPages = TREE_MAX_PAGES): number[] {
  const pages = Math.min(Math.ceil(total / pageSize), maxPages);
  return Array.from({ length: Math.max(0, pages - 1) }, (_, i) => i + 2);
}

/** Nur Dateien (`blob`), ohne Ordner und Submodule (`commit`) */
export function blobPaths(entries: { path?: string; type?: string }[]): string[] {
  return entries.flatMap((entry) => (entry.type === "blob" && entry.path ? [entry.path] : []));
}

/**
 * Der Ref wird erst zum Commit aufgelöst: In die Route `/trees/{sha}` passt kein Branch mit Schrägstrich, die Routen
 * für Branches und Tags, die findRef nutzt, enden auf `/*` (routers/api/v1/api.go).
 */
export async function listFiles(owner: string, repo: string, ref: string): Promise<Result<FileIndex>> {
  const resolved = await findRef(owner, repo, ref);
  if (!resolved.ok) return resolved;
  const path = { ...repoPath(owner, repo), sha: resolved.data.commit || ref };
  const page = (number: number) =>
    call(() =>
      forgejo().GET("/repos/{owner}/{repo}/git/trees/{sha}", {
        params: { path, query: { recursive: true, page: number, per_page: TREE_PAGE_SIZE } },
      }),
    );
  const first = await page(1);
  if (!first.ok) return first;
  const total = first.data.total_count ?? 0;
  const rest = await Promise.all(remainingPages(total).map(page));
  const entries = [...(first.data.tree ?? [])];
  for (const result of rest) {
    if (!result.ok) return result;
    entries.push(...(result.data.tree ?? []));
  }
  return { ok: true, data: { files: blobPaths(entries), truncated: total > FILE_INDEX_LIMIT } };
}

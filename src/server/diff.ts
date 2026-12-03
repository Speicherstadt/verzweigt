import { diffStats, parseDiff } from "../lib/diff.ts";
import type { DiffFile } from "../lib/types.ts";
import { unwrap } from "./fns/shared.ts";
import { fetchRaw } from "./forgejo/client.ts";

/** Größe des Diffs, ab der Verzweigt ihn nicht mehr zeigt, sondern zu Forgejo verlinkt */
const MAX_DIFF_BYTES = 8 * 1024 * 1024;

export type LoadedDiff = {
  files: DiffFile[];
  stats: { additions: number; deletions: number; files: number };
  truncated: boolean;
};

/** Lädt einen Diff von Forgejo (Commit oder Pull Request) und zerlegt ihn in Dateien; zu große ohne Inhalt */
export async function loadDiff(path: string): Promise<LoadedDiff> {
  const diff = unwrap(await fetchRaw(path));
  const length = Number(diff.headers.get("content-length") ?? 0);
  const text = length > MAX_DIFF_BYTES ? "" : await diff.text();
  const truncated = length > MAX_DIFF_BYTES || text.length > MAX_DIFF_BYTES;
  const files = truncated ? [] : parseDiff(text);
  return { files, stats: diffStats(files), truncated };
}

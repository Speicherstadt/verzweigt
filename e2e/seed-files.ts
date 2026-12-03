/**
 * Testdaten für die Dateisuche (Issue #3): ein eigenes Repo acme/many-files mit mehr Dateien, als die Suche lädt
 * (FILE_INDEX_LIMIT in src/lib/file-finder.ts). Alle in einem Commit über die API; das dauert gut zwei Minuten, deshalb
 * ist die Beschreibung des Repos der Marker: Erst am Ende gesetzt, sonst wird das halb angelegte Repo neu gebaut.
 * Tests lesen nur.
 */
import type { Forgejo } from "./forgejo.ts";
import { client, SEED } from "./seed.ts";

export const FILES = {
  repo: "many-files",
  count: 10_001,
  perFolder: 100,
  marker: "More files than the file finder loads",
} as const;

/** Pfad der Datei `i`: je `perFolder` Dateien in einem Ordner */
export const manyFilePath = (i: number) => `folder-${Math.floor(i / FILES.perFolder)}/file-${i}.txt`;

export async function seedFiles(forgejo: Forgejo): Promise<void> {
  const admin = client(forgejo);
  const repoPath = `/repos/${SEED.org}/${FILES.repo}`;
  const existing = await admin<{ description: string }>("GET", repoPath).catch(() => null);
  if (existing?.description === FILES.marker) return;
  if (existing) await admin("DELETE", repoPath);
  await admin("POST", `/orgs/${SEED.org}/repos`, { name: FILES.repo, auto_init: true, readme: "Default" });
  await admin("POST", `${repoPath}/contents`, {
    message: "Add many files",
    branch: "main",
    files: Array.from({ length: FILES.count }, (_, i) => ({
      operation: "create",
      path: manyFilePath(i),
      content: Buffer.from(`file ${i}\n`).toString("base64"),
    })),
  });
  await admin("PATCH", repoPath, { description: FILES.marker });
}

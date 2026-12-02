import type { DiffFile } from "./types.ts";

/**
 * Zerlegt einen Unified Diff aus git (GET /repos/{owner}/{repo}/git/commits/{sha}.diff) in Dateien. Die Darstellung
 * übernimmt @git-diff-view/react; hier entstehen nur die Abschnitte je Datei und die Zählung für die Übersicht.
 */

/** Ab so vielen Zeilen bekommt eine Datei keinen Patch, sondern den Link zu Forgejo */
export const MAX_PATCH_LINES = 20_000;

const HEADER = /^diff --git a\/(.*) b\/(.*)$/;

function unquote(name: string): string {
  return name.startsWith('"') && name.endsWith('"') ? name.slice(1, -1) : name;
}

function parseFile(lines: string[]): DiffFile {
  const header = HEADER.exec(lines[0] ?? "");
  let oldName = unquote(header?.[1] ?? "");
  let newName = unquote(header?.[2] ?? "");
  let status: DiffFile["status"] = "modified";
  let binary = false;
  let additions = 0;
  let deletions = 0;
  let inHunk = false;
  for (const line of lines.slice(1)) {
    if (inHunk) {
      if (line.startsWith("+")) additions++;
      else if (line.startsWith("-")) deletions++;
      continue;
    }
    if (line.startsWith("@@")) inHunk = true;
    else if (line.startsWith("new file mode")) status = "added";
    else if (line.startsWith("deleted file mode")) status = "deleted";
    else if (line.startsWith("rename from ")) {
      oldName = line.slice("rename from ".length);
      status = "renamed";
    } else if (line.startsWith("rename to ")) newName = line.slice("rename to ".length);
    else if (line.startsWith("Binary files ") || line === "GIT binary patch") binary = true;
  }
  const patch = lines.length > MAX_PATCH_LINES ? "" : lines.join("\n");
  return { oldName, newName, status, additions, deletions, binary, patch };
}

/** Teilt den Diff an jeder Zeile „diff --git“ */
export function parseDiff(diff: string): DiffFile[] {
  const files: DiffFile[] = [];
  let current: string[] | undefined;
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      if (current) files.push(parseFile(current));
      current = [line];
    } else if (current) current.push(line);
  }
  if (current) files.push(parseFile(trimTrailingEmpty(current)));
  return files;
}

function trimTrailingEmpty(lines: string[]): string[] {
  let end = lines.length;
  while (end > 1 && lines[end - 1] === "") end--;
  return lines.slice(0, end);
}

/** Summe der Zeilen und Dateien für den Kopf der Commit-Ansicht */
export function diffStats(files: DiffFile[]): { additions: number; deletions: number; files: number } {
  return files.reduce(
    (sum, file) => ({
      additions: sum.additions + file.additions,
      deletions: sum.deletions + file.deletions,
      files: sum.files + 1,
    }),
    { additions: 0, deletions: 0, files: 0 },
  );
}

/** Ob eine Datei anfangs eingeklappt ist: große Dateien und alles nach den ersten Dateien eines großen Commits */
export function collapsedByDefault(file: DiffFile, index: number, total: number): boolean {
  const changed = file.additions + file.deletions;
  return file.patch === "" || changed > 400 || (total > 20 && index >= 10);
}

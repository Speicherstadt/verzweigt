/**
 * Vergleich zweier Refs für „Pull Request anlegen“: URL wie in Forgejo (`/{owner}/{repo}/compare/{base}...{head}`,
 * routers/web/web.go), Dateien aus den Commits des Vergleichs und die Antworten beim Anlegen.
 */

import type { CommitSummary } from "./types.ts";

export type ComparedFile = { path: string; status: "added" | "deleted" | "modified" };

export type CompareInfo = {
  base: string;
  head: string;
  /** Commits, die der Kopf mehr hat als die Basis, neueste zuerst; begrenzt (MAX_COMPARE_COMMITS) */
  commits: CommitSummary[];
  totalCommits: number;
  files: ComparedFile[];
};

/**
 * Basis und Kopf aus dem Splat, wie CompareDiff in routers/web/repo/compare.go: `base...head`, sonst `base..head`,
 * sonst nur der Kopf gegen den Standard-Branch; ohne Splat beide der Standard-Branch.
 */
export function parseBasehead(splat: string, defaultBranch: string): { base: string; head: string } {
  if (!splat) return { base: defaultBranch, head: defaultBranch };
  for (const separator of ["...", ".."]) {
    const at = splat.indexOf(separator);
    if (at >= 0) return { base: splat.slice(0, at), head: splat.slice(at + separator.length) };
  }
  return { base: defaultBranch, head: splat };
}

export const compareSplat = (base: string, head: string) => `${base}...${head}`;

/** Ein Kopf aus einem Fork (`owner:branch`); den bietet Verzweigt nicht an, die Auswahl kennt nur eigene Branches */
export const isForkHead = (head: string) => head.includes(":");

/**
 * Die geänderten Dateien des Vergleichs aus den Dateien je Commit (GET …/compare/{basehead} liefert keinen Patch,
 * nur `files` je Commit mit added, modified oder removed; ToCommit in services/convert/git_commit.go). `commits`
 * neueste zuerst wie in der Antwort. Eine Datei, die erst angelegt und später gelöscht wurde, fällt heraus; eine, die
 * geändert und wieder zurückgeändert wurde, bleibt als geändert stehen, das sieht man erst im Diff des Pull Requests.
 */
export function netFiles(commits: { files: { filename: string; status: string }[] }[]): ComparedFile[] {
  const seen = new Map<string, { first: string; last: string }>();
  for (const commit of [...commits].reverse()) {
    for (const file of commit.files) {
      const entry = seen.get(file.filename);
      if (entry) entry.last = file.status;
      else seen.set(file.filename, { first: file.status, last: file.status });
    }
  }
  const files: ComparedFile[] = [];
  for (const [path, { first, last }] of seen) {
    const created = first === "added";
    const removed = last === "removed";
    if (created && removed) continue;
    files.push({ path, status: created ? "added" : removed ? "deleted" : "modified" });
  }
  return files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

export type CreatePullFailure =
  | { reason: "exists"; number: number | null }
  | { reason: "no_changes" | "not_found" | "forbidden" | "invalid" | "unknown" };

/**
 * Grund einer Ablehnung von POST …/pulls (CreatePullRequest in routers/api/v1/repo/pull.go): 409, wenn es schon
 * einen offenen Pull Request für Kopf und Basis gibt; die Nummer steht als `issue_id` in der Meldung
 * (ErrPullRequestAlreadyExists in models/issues/pull.go). 422 bei gleichen Branches oder unbekannten Personen,
 * 404 bei unbekannten Branches.
 */
export function createPullFailure(status: number, message: string): CreatePullFailure {
  if (status === 409) {
    const match = /issue_id: (\d+)/.exec(message);
    return { reason: "exists", number: match ? Number(match[1]) : null };
  }
  if (status === 422) return { reason: message.includes("no changes") ? "no_changes" : "invalid" };
  if (status === 404) return { reason: "not_found" };
  if (status === 401 || status === 403) return { reason: "forbidden" };
  return { reason: "unknown" };
}

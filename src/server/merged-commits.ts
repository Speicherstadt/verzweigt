/** Welche Commits ein Merge auf den Ziel-Branch gebracht hat; Forgejo nennt nur den letzten und nicht die Variante */

export type CommitRef = { sha: string; parents: string[]; date: string; message: string };

/** Beim Rebase bleiben Text und Zeit des Autors, nur die SHA ist neu */
const isSame = (one: CommitRef | undefined, other: CommitRef | undefined) =>
  one !== undefined && other !== undefined && one.date === other.date && one.message === other.message;

/**
 * Die Commits, deren Diff zum ersten Vorgänger zusammen der Merge ist, neueste zuerst. Beim Merge-Commit und bei Squash
 * ist es einer, bei Rebase und Fast-forward alle des Pull Requests, die auf dem Ziel noch fehlten. `history` beginnt
 * mit dem gemergten Commit, `own` sind die Commits des Pull Requests, beide neueste zuerst. null, wenn es sich nicht
 * sagen lässt: Bei einem Fast-forward kann ein Merge aus dem Ziel-Branch darunter sein.
 */
export function mergedCommits(history: CommitRef[], own: CommitRef[]): string[] | null {
  const [tip] = history;
  if (!tip) return null;
  const forwarded = tip.sha === own[0]?.sha;
  if (!forwarded && (tip.parents.length > 1 || !isSame(tip, own[0]))) return [tip.sha];
  if (forwarded && own.some((commit) => commit.parents.length > 1)) return null;
  const range: CommitRef[] = [];
  const left = { at: 0 };
  for (const commit of history) {
    if (range.length > 0 && range.at(-1)?.parents[0] !== commit.sha) break;
    const at = own.findIndex((candidate, index) => index >= left.at && isSame(commit, candidate));
    if (at < 0) break;
    if (commit.parents.length > 1) return null;
    range.push(commit);
    left.at = at + 1;
  }
  return range.map((commit) => commit.sha);
}

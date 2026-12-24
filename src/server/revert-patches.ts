import { readCapped } from "../lib/patch.ts";
import { type ReverseFailure, reversePatch, withBinaries } from "../lib/reverse-patch.ts";
import { bodyLines, MAX_DIFF_BYTES } from "./diff.ts";
import { unwrap } from "./fns/shared.ts";
import { call, fetchRaw, forgejo } from "./forgejo/client.ts";
import type { components } from "./forgejo/schema.gen.ts";
import { type CommitRef, mergedCommits } from "./merged-commits.ts";

/** Die umgekehrten Patches zu einem gemergten Pull Request */

/** So viele Commits nimmt Verzweigt höchstens einzeln zurück (Rebase, Fast-forward) */
const MAX_COMMITS = 20;

type Failure = { ok: false; reason: ReverseFailure | "too_large" };

const toCommitRef = (commit: components["schemas"]["Commit"]): CommitRef => ({
  sha: commit.sha ?? "",
  parents: (commit.parents ?? []).map((parent) => parent.sha ?? ""),
  date: commit.commit?.author?.date ?? "",
  message: commit.commit?.message ?? "",
});

/** Ein Diff als Text; null über MAX_DIFF_BYTES */
const loadText = async (path: string) => readCapped(bodyLines(unwrap(await fetchRaw(path))), MAX_DIFF_BYTES);

/** Die Commits, die der Merge auf den Ziel-Branch gebracht hat, neueste zuerst */
async function loadMerged(owner: string, repo: string, number: number, sha: string): Promise<string[] | null> {
  const path = { owner, repo };
  const query = { limit: MAX_COMMITS + 1, files: false, verification: false };
  const [history, own] = await Promise.all([
    call(() =>
      forgejo().GET("/repos/{owner}/{repo}/commits", { params: { path, query: { ...query, sha, stat: false } } }),
    ),
    call(() =>
      forgejo().GET("/repos/{owner}/{repo}/pulls/{index}/commits", {
        params: { path: { ...path, index: number }, query },
      }),
    ),
  ]);
  return mergedCommits(unwrap(history).map(toCommitRef), unwrap(own).map(toCommitRef));
}

/**
 * Je gemergtem Commit ein umgekehrter Patch, neueste zuerst. Maßstab ist, was der Merge am Ziel geändert hat, wie bei
 * `git revert`: Der Diff des Pull Requests zählt auch mit, was dort schon war, etwa aus einem zuvor gemergten, auf dem
 * dieser aufbaut. Aus ihm kommt nur der Inhalt der Binärdateien, der im Diff eines Commits fehlt.
 */
export async function loadReversed(
  owner: string,
  repo: string,
  number: number,
  sha: string,
): Promise<{ ok: true; patches: string[] } | Failure> {
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const commits = await loadMerged(owner, repo, number, sha);
  if (!commits) return { ok: false, reason: "unsupported" };
  if (commits.length > MAX_COMMITS) return { ok: false, reason: "too_large" };
  const [whole, ...diffs] = await Promise.all([
    loadText(`${base}/pulls/${number}.diff?binary=true`),
    ...commits.map((commit) => loadText(`${base}/git/commits/${commit}.diff`)),
  ]);
  const patches: string[] = [];
  for (const diff of diffs) {
    if (diff === null || whole === null || whole === undefined) return { ok: false, reason: "too_large" };
    // Text, der kein UTF-8 ist, käme verändert zurück: Die API nimmt den Patch nur als JSON
    if (diff.includes("\uFFFD")) return { ok: false, reason: "unsupported" };
    const reversed = reversePatch(withBinaries(diff, whole));
    if (reversed.ok) patches.push(reversed.patch);
    else if (reversed.reason !== "empty") return reversed;
  }
  return patches.length > 0 ? { ok: true, patches } : { ok: false, reason: "empty" };
}

import { FORGEJO_URL } from "./ports.ts";
import { SEED } from "./seed.ts";

/** Werte aus den Testdaten, die erst Forgejo kennt (SHAs), über die öffentliche API */

async function commitsOf(path: string): Promise<{ sha: string; commit: { message: string } }[]> {
  const response = await fetch(
    `${FORGEJO_URL}/api/v1/repos/${SEED.org}/${SEED.repo}/commits?path=${path}&limit=50&stat=false&files=false&verification=false`,
  );
  if (!response.ok) throw new Error(`commits: ${response.status}`);
  return response.json();
}

/** Der Commit „Regenerate fixtures“ mit 30 geänderten Dateien */
export async function bigDiffSha(): Promise<string> {
  const commits = await commitsOf("fixtures");
  const sha = commits.find((c) => c.commit.message.startsWith("Regenerate"))?.sha;
  if (!sha) throw new Error("big diff commit missing");
  return sha;
}

/** Ein Commit am Changelog: ändert eine Datei mit Kontextzeilen (Zeilennummern in beiden Spalten) */
export async function contextSha(): Promise<string> {
  const commits = await commitsOf("CHANGELOG.md");
  const sha = commits.find((c) => c.commit.message.trim() === `Changelog: entry ${SEED.changelogCommits}`)?.sha;
  if (!sha) throw new Error("changelog commit missing");
  return sha;
}

/** Der erste Commit mit Quellen, README und Bild (kleiner Diff) */
export async function sourcesSha(): Promise<string> {
  const commits = await commitsOf("src");
  const sha = commits.at(-1)?.sha;
  if (!sha) throw new Error("sources commit missing");
  return sha;
}

/**
 * Testdaten für Phase 3 in acme/showcase: ein offener Pull Request von alice mit Review, Zeilenkommentar und
 * Prüfung, einer mit Konflikt und ein gemergter. `main` bleibt unverändert; Konflikt und Merge treffen `develop`.
 * Läuft auch auf einem wiederverwendeten Container, solange showcase noch keine Pull Requests hat.
 */
import type { Forgejo } from "./forgejo.ts";
import { type Api, client, SEED } from "./seed.ts";

export const PULLS = {
  /** Offen, von alice nach main, zwei Commits in src/main.ts, Review des Administrators mit Zeilenkommentar */
  greeting: { number: 4, title: "Greet the user by name", branch: "feature/greeting" },
  /** Offen nach develop, README kollidiert mit einem späteren Commit auf develop */
  conflict: { number: 5, title: "Rewrite the README intro", branch: "conflict/readme" },
  /** Gemergt nach develop */
  merged: { number: 6, title: "Explain the guide", branch: "docs/guide" },
  /** Zeile in src/main.ts, an der der Zeilenkommentar steht (neue Seite) */
  commentLine: 5,
  comment: "Should this be configurable?",
  check: "ci / test",
} as const;

// Erst beim Aufruf: seed.ts importiert diese Datei, SEED ist beim Laden noch nicht da
const repoPath = () => `/repos/${SEED.org}/${SEED.repo}`;
const b64 = (text: string) => Buffer.from(text).toString("base64");

/**
 * Schreibt eine Datei auf einen Branch, auf Wunsch als neuen Branch von `from`; gibt den Commit zurück. Ohne `repo`
 * (Pfad wie `/repos/acme/showcase`) in acme/showcase.
 */
export async function writeFile(
  api: Api,
  options: { branch: string; from?: string; path: string; content: string; message: string; repo?: string },
): Promise<string> {
  const repo = options.repo ?? repoPath();
  const ref = options.from ?? options.branch;
  const current = await api<{ sha: string }>("GET", `${repo}/contents/${options.path}?ref=${ref}`).catch(() => null);
  const result = await api<{ commit: { sha: string } }>("POST", `${repo}/contents`, {
    message: options.message,
    branch: ref,
    ...(options.from ? { new_branch: options.branch } : {}),
    files: [
      current
        ? { operation: "update", path: options.path, content: b64(options.content), sha: current.sha }
        : { operation: "create", path: options.path, content: b64(options.content) },
    ],
  });
  return result.commit.sha;
}

const GREETING_1 = `import { add } from "./lib/math.ts";

/** Entry point of the showcase */
export function main(name = "world"): number {
  console.log(\`Hello, \${name}!\`);
  const result = add(20, 22);
  console.log(\`The answer is \${result}\`);
  return result;
}

main();
`;

const GREETING_2 = GREETING_1.replace("main();", "main(process.argv[2]);");

export async function seedPulls(forgejo: Forgejo): Promise<void> {
  const admin = client(forgejo);
  const alice = client(forgejo, SEED.user);
  const existing = await admin<unknown[]>("GET", `${repoPath()}/pulls?state=all&limit=1`);
  if (existing.length > 0) return;

  // #4: offen, von alice, mit Review und Prüfung
  await writeFile(alice, {
    branch: PULLS.greeting.branch,
    from: "main",
    path: "src/main.ts",
    content: GREETING_1,
    message: "Greet the user",
  });
  const head = await writeFile(alice, {
    branch: PULLS.greeting.branch,
    path: "src/main.ts",
    content: GREETING_2,
    message: "Take the name from the command line",
  });
  await alice("POST", `${repoPath()}/pulls`, {
    title: PULLS.greeting.title,
    body: "Says hello before the answer.\n\nRefs #2",
    head: PULLS.greeting.branch,
    base: "main",
  });
  await admin("POST", `${repoPath()}/statuses/${head}`, {
    context: PULLS.check,
    state: "success",
    description: "All tests passed",
    target_url: "https://ci.example.org/runs/1",
  });
  await admin("POST", `${repoPath()}/pulls/${PULLS.greeting.number}/reviews`, {
    event: "COMMENT",
    body: "Nice idea.",
    commit_id: head,
    comments: [{ path: "src/main.ts", body: PULLS.comment, new_position: PULLS.commentLine }],
  });

  // #5: Konflikt mit develop
  await writeFile(admin, {
    branch: PULLS.conflict.branch,
    from: "develop",
    path: "docs/guide.md",
    content: "# Guide\n\nStart with the README.\n",
    message: "Shorter guide intro",
  });
  await admin("POST", `${repoPath()}/pulls`, {
    title: PULLS.conflict.title,
    body: "",
    head: PULLS.conflict.branch,
    base: "develop",
  });

  // #6: gemergt nach develop; danach ändert develop dieselbe Zeile wie #5
  await writeFile(admin, {
    branch: PULLS.merged.branch,
    from: "develop",
    path: "docs/guide.md",
    content: "# Guide\n\nRead the [README](../README.md) first, then the source.\n",
    message: "Explain the guide",
  });
  await admin("POST", `${repoPath()}/pulls`, { title: PULLS.merged.title, head: PULLS.merged.branch, base: "develop" });
  await mergeWhenReady(admin, PULLS.merged.number);
}

/** Forgejo prüft neue Pull Requests im Hintergrund; bis dahin lehnt es den Merge ab */
export async function mergeWhenReady(api: Api, number: number, style = "merge"): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const pull = await api<{ mergeable: boolean }>("GET", `${repoPath()}/pulls/${number}`);
    if (pull.mergeable) {
      await api("POST", `${repoPath()}/pulls/${number}/merge`, { Do: style });
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Pull request #${number} did not become mergeable`);
}

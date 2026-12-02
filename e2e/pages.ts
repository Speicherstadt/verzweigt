import { bigDiffSha, contextSha, sourcesSha } from "./data.ts";

/** Alle Seiten aus Phase 1 mit Testdaten; dieselbe Liste prüfen axe (accessibility.spec.ts) und die Screenshots */
export async function allPages(): Promise<{ name: string; path: string }[]> {
  const [big, small, context] = await Promise.all([bigDiffSha(), sourcesSha(), contextSha()]);
  return [
    { name: "explore", path: "/" },
    { name: "owner", path: "/acme" },
    { name: "user", path: "/alice" },
    { name: "repo", path: "/acme/showcase" },
    { name: "repo-empty", path: "/acme/empty" },
    { name: "repo-mirror", path: "/acme/showcase-mirror" },
    { name: "tree", path: "/acme/showcase/tree/main/src" },
    { name: "tree-large", path: "/acme/showcase/tree/main/many" },
    { name: "blob-code", path: "/acme/showcase/blob/main/src/main.ts" },
    { name: "blob-markdown", path: "/acme/showcase/blob/main/docs/guide.md" },
    { name: "blob-image", path: "/acme/showcase/blob/main/logo.png" },
    { name: "blob-binary", path: "/acme/showcase/blob/main/data/archive.bin" },
    { name: "blob-large", path: "/acme/showcase/blob/main/data/large.txt" },
    { name: "commits", path: "/acme/showcase/commits/main" },
    { name: "commit", path: `/acme/showcase/commit/${small}` },
    { name: "commit-split", path: `/acme/showcase/commit/${big}?view=split` },
    { name: "commit-context", path: `/acme/showcase/commit/${context}` },
    { name: "releases", path: "/acme/showcase/releases" },
    { name: "not-found", path: "/acme/does-not-exist" },
  ];
}

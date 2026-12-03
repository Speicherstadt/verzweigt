import { type ReactNode, useMemo, useRef, useState } from "react";
import type { Repo } from "~/lib/types.ts";
import { FileFinder } from "./FileFinder.tsx";
import { KeyboardHelp, repoKeys } from "./KeyboardHelp.tsx";
import { RepoKeysContext } from "./repo-keys.ts";
import { useShortcuts } from "./use-shortcuts.ts";

/**
 * Tastenkürzel auf jeder Seite eines Repos: `t` sucht Dateien im Ref der Seite (ohne Ref-Auswahl im
 * Standard-Branch), `?` zeigt die Kürzel. `w` hört in der Ref-Auswahl selbst (RefPicker). Den Ref der Seite hält
 * ein Ref statt eines Zustands: Ein Update über der Seite, während sie noch hydriert, ließe React sie neu zeichnen,
 * und ein Klick in dieser Zeit ginge verloren.
 */
export function RepoKeys({ repo, children }: { repo: Repo; children: ReactNode }) {
  const [searched, setSearched] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const pageRef = useRef<string | null>(null);
  const keys = useMemo(
    () => ({
      openFinder: () => setSearched(pageRef.current ?? repo.defaultBranch),
      showRef: (ref: string | null) => {
        pageRef.current = ref;
      },
    }),
    [repo.defaultBranch],
  );
  useShortcuts(repo.empty ? { "?": () => setHelp(true) } : { t: keys.openFinder, "?": () => setHelp(true) });
  return (
    <RepoKeysContext.Provider value={keys}>
      {children}
      {repo.empty || searched === null ? null : (
        <FileFinder owner={repo.owner} repo={repo.name} gitRef={searched} close={() => setSearched(null)} />
      )}
      <KeyboardHelp keys={repoKeys()} open={help} setOpen={setHelp} />
    </RepoKeysContext.Provider>
  );
}

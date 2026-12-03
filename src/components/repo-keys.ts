import { createContext, useContext } from "react";

/**
 * Tastenkürzel eines Repos (RepoKeys): Die Ref-Auswahl meldet den Ref der Seite, in dem `t` sucht, und der Knopf
 * „Go to file“ öffnet dieselbe Suche wie `t`.
 */
export const RepoKeysContext = createContext<{ openFinder: () => void; showRef: (ref: string | null) => void }>({
  openFinder: () => {},
  showRef: () => {},
});

export const useRepoKeys = () => useContext(RepoKeysContext);

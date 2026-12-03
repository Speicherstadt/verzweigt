import type { Pull, PullPage } from "./types.ts";

type Settling = Pick<PullPage, "checks" | "autoMerge"> & {
  issue: Pick<Pull, "state" | "merged" | "mergeable" | "draft">;
};

/**
 * Ob sich der Stand eines offenen Pull Requests gleich von selbst ändert, ohne dass jemand etwas tut: Prüfungen laufen,
 * ein Auto-Merge wartet, oder Forgejo prüft auf Konflikte. Die API hat keinen Push-Kanal; die Seite lädt dann nach.
 * `mergeable: false` heißt auch „prüft gerade“ (Mergeable in models/issues/pull.go), etwa nach einem Push in den
 * Ziel-Branch; bei einem echten Konflikt lädt die Seite deshalb ebenfalls nach, solange sie offen ist.
 */
export function pullIsSettling(page: Settling): boolean {
  const pull = page.issue;
  if (pull.state !== "open" || pull.merged) return false;
  return page.checks.state === "pending" || page.autoMerge !== null || (!pull.mergeable && !pull.draft);
}

import type { Pull, PullPage } from "./types.ts";

type Settling = Pick<PullPage, "checks" | "autoMerge"> & {
  issue: Pick<Pull, "state" | "merged" | "mergeable" | "draft"> & { head: { sha: string }; base: { sha: string } };
};

/**
 * Wie lange `mergeable: false` allein die Seite nachladen lässt. Die API sagt nicht, ob Forgejo noch prüft oder ein
 * Konflikt besteht (Mergeable in models/issues/pull.go, ToAPIPullRequest in services/convert/pull.go gibt `Status`
 * nicht heraus); eine Prüfung dauert Sekunden, ein Konflikt bleibt.
 */
export const CHECKING_MS = 60_000;

/** Seit wann der Pull Request bei diesem Kopf und dieser Spitze des Ziels nicht mergeable ist */
export type Unmergeable = { heads: string; since: number };

/**
 * Ob sich der Stand eines offenen Pull Requests gleich von selbst ändert, ohne dass jemand etwas tut: Prüfungen laufen,
 * ein Auto-Merge wartet, oder Forgejo prüft auf Konflikte. Die API hat keinen Push-Kanal; die Seite lädt dann nach.
 * `mergeable: false` heißt auch „prüft gerade“, etwa nach einem Push in den Ziel-Branch; das gilt höchstens
 * `CHECKING_MS` je Stand von Kopf und Ziel, denn ein neuer Commit auf einer Seite stößt eine neue Prüfung an
 * (AddTestPullRequestTask in services/pull/pull.go). `previous` ist das `unmergeable` des letzten Aufrufs.
 */
export function pullRefresh(
  page: Settling,
  previous: Unmergeable | null,
  now: number,
): { settling: boolean; unmergeable: Unmergeable | null } {
  const pull = page.issue;
  const open = pull.state === "open" && !pull.merged;
  const heads = `${pull.head.sha}…${pull.base.sha}`;
  const unmergeable =
    open && !pull.mergeable && !pull.draft ? (previous?.heads === heads ? previous : { heads, since: now }) : null;
  const checking = unmergeable !== null && now - unmergeable.since < CHECKING_MS;
  const settling = open && (page.checks.state === "pending" || page.autoMerge !== null || checking);
  return { settling, unmergeable };
}

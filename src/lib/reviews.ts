import type { Pull, Review } from "./types.ts";

const DECISIVE = new Set<Review["state"]>(["approved", "changes_requested", "request_review"]);

/**
 * Je Person ihr maßgebliches Review, ohne verworfene und ohne Team-Anfragen (ohne Login). Wie in Forgejo zählt das
 * letzte Zustimmen, Ablehnen oder Anfragen (GetReviewsByIssueID in models/issues/review_list.go); ein späteres
 * Kommentar-Review ändert daran nichts. Wer nur kommentiert hat, steht mit dem letzten Kommentar da.
 */
export function latestReviews(reviews: Review[]): Review[] {
  const latest = new Map<string, Review>();
  for (const review of reviews) {
    if (review.dismissed || !review.author.login) continue;
    const current = latest.get(review.author.login);
    if (DECISIVE.has(review.state) || !current || !DECISIVE.has(current.state)) latest.set(review.author.login, review);
  }
  return [...latest.values()];
}

/** Wer Änderungen angefordert und wer zugestimmt hat, für den Stand im Merge-Panel */
export function reviewVerdict(reviews: Review[]): { changesRequested: string[]; approved: string[] } {
  const latest = latestReviews(reviews);
  const by = (state: Review["state"]) => latest.filter((review) => review.state === state).map((r) => r.author.login);
  return { changesRequested: by("changes_requested"), approved: by("approved") };
}

/** Was der Knopf „Zustimmen“ im Kopf eines Pull Requests zeigt: nichts, den Knopf oder die eigene Zustimmung */
export type QuickApproval = "hidden" | "offer" | "approved";

/**
 * Ob die angemeldete Person mit einem Klick zustimmen kann. Forgejo lehnt nur die Zustimmung zum eigenen Pull Request
 * ab (preparePullReviewType in routers/api/v1/repo/pull_review.go); Leserecht, geschlossene Pull Requests und
 * Entwürfe (WIP) nimmt die API an. Offiziell zählt eine Zustimmung ohne Freigabeliste im Branch-Schutz nur mit
 * Schreibrecht, mit Liste nur von Personen und Teams darauf (IsOfficialReviewer in models/issues/review.go,
 * IsUserOfficialReviewer in models/git/protected_branch.go), und nach dem Merge ändert sie nichts mehr: Den Knopf gibt
 * es nur mit Schreibrecht am offenen Pull Request, auch an Entwürfen; die Liste kennt die Seite nicht. Wer schon zugestimmt hat und seitdem keinen neuen Diff
 * sieht (`stale`), bekommt den Stand statt des Knopfs.
 */
export function quickApproval(
  page: { issue: Pick<Pull, "author" | "state" | "merged">; reviews: Review[]; canTriage: boolean },
  viewer: string | null,
): QuickApproval {
  const { issue } = page;
  if (viewer === null || viewer === issue.author.login || !page.canTriage) return "hidden";
  if (issue.state !== "open" || issue.merged) return "hidden";
  const own = latestReviews(page.reviews).find((review) => review.author.login === viewer);
  return own?.state === "approved" && !own.stale ? "approved" : "offer";
}

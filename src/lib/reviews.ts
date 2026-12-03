import type { Review } from "./types.ts";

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

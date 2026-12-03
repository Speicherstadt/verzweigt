import { describe, expect, it } from "vitest";
import {
  hasConflict,
  isBroken,
  isReady,
  isWaitingOn,
  matchesPullFilter,
  officialApprovals,
  type PullFlags,
  reviewStatus,
} from "./pull-filters.ts";
import type { Review } from "./types.ts";

const review = (id: number, login: string, state: Review["state"], extra: Partial<Review> = {}): Review => ({
  id,
  author: { login, avatar: "" },
  state,
  stale: false,
  dismissed: false,
  official: true,
  submittedAt: "",
  ...extra,
});

const ready: PullFlags = {
  state: "open",
  draft: false,
  mergeable: true,
  checks: "success",
  review: "approved",
  approvals: 1,
  requiredApprovals: 1,
  waitingOnViewer: false,
};

describe("reviewStatus", () => {
  it("ist offen ohne Reviews und mit reinen Kommentaren", () => {
    expect(reviewStatus([])).toBe("none");
    expect(reviewStatus([review(1, "bob", "commented")])).toBe("none");
  });

  it("zählt nur offizielle Zustimmungen", () => {
    expect(reviewStatus([review(1, "bob", "approved", { official: false })])).toBe("none");
    expect(reviewStatus([review(1, "bob", "approved")])).toBe("approved");
  });

  it("angeforderte Änderungen gehen vor Zustimmung, bis die Person zustimmt", () => {
    expect(reviewStatus([review(1, "bob", "approved"), review(2, "carol", "changes_requested")])).toBe(
      "changes_requested",
    );
    expect(reviewStatus([review(1, "carol", "changes_requested"), review(2, "carol", "approved")])).toBe("approved");
  });

  it("übergeht verworfene Reviews", () => {
    expect(reviewStatus([review(1, "bob", "approved", { dismissed: true })])).toBe("none");
  });
});

describe("officialApprovals", () => {
  it("zählt je Person das maßgebliche Review, wenn es offiziell zustimmt", () => {
    const reviews = [
      review(1, "bob", "approved"),
      review(2, "carol", "approved"),
      review(3, "dave", "approved", { official: false }),
      review(4, "erin", "approved", { dismissed: true }),
    ];
    expect(officialApprovals(reviews)).toBe(2);
  });

  it("eine neue Anfrage nimmt die frühere Zustimmung der Person zurück", () => {
    expect(officialApprovals([review(1, "bob", "approved"), review(2, "bob", "request_review")])).toBe(0);
  });
});

describe("hasConflict", () => {
  it("nur an offenen Pull Requests, die keine Entwürfe sind", () => {
    expect(hasConflict({ state: "open", draft: false, mergeable: false })).toBe(true);
    expect(hasConflict({ state: "open", draft: true, mergeable: false })).toBe(false);
    expect(hasConflict({ state: "closed", draft: false, mergeable: false })).toBe(false);
  });
});

describe("isReady", () => {
  it("grün, ohne Konflikt, kein Entwurf und zugestimmt", () => {
    expect(isReady(ready)).toBe(true);
  });

  it("auch ohne Prüfungen", () => {
    expect(isReady({ ...ready, checks: "" })).toBe(true);
  });

  it("ohne Zustimmung, wenn der Ziel-Branch keine verlangt", () => {
    expect(isReady({ ...ready, review: "none", approvals: 0, requiredApprovals: 0 })).toBe(true);
  });

  it("erst mit so vielen Zustimmungen, wie der Branch-Schutz verlangt", () => {
    expect(isReady({ ...ready, approvals: 1, requiredApprovals: 2 })).toBe(false);
    expect(isReady({ ...ready, approvals: 2, requiredApprovals: 2 })).toBe(true);
  });

  it.each([
    ["Prüfung läuft", { checks: "pending" }],
    ["Prüfung mit Warnung", { checks: "warning" }],
    ["Prüfung rot", { checks: "failure" }],
    ["Konflikt", { mergeable: false }],
    ["Entwurf", { draft: true }],
    ["Änderungen angefordert", { review: "changes_requested" }],
    ["Änderungen angefordert ohne Pflicht-Review", { review: "changes_requested", approvals: 0, requiredApprovals: 0 }],
    ["ohne Zustimmung", { review: "none", approvals: 0 }],
    ["geschlossen", { state: "closed" }],
  ] as const)("nicht bei %s", (_, change) => {
    expect(isReady({ ...ready, ...change })).toBe(false);
  });
});

describe("isBroken", () => {
  it("bei roter Prüfung, Fehler oder Konflikt", () => {
    expect(isBroken({ ...ready, checks: "failure" })).toBe(true);
    expect(isBroken({ ...ready, checks: "error" })).toBe(true);
    expect(isBroken({ ...ready, mergeable: false })).toBe(true);
  });

  it("nicht bei laufender Prüfung, Entwurf oder geschlossen", () => {
    expect(isBroken({ ...ready, checks: "pending" })).toBe(false);
    expect(isBroken({ ...ready, draft: true, mergeable: false })).toBe(false);
    expect(isBroken({ ...ready, state: "closed", checks: "failure" })).toBe(false);
  });
});

describe("isWaitingOn", () => {
  const viewer = { login: "alice", teams: [7] };

  it("wenn das letzte entscheidende Review der Person eine Anfrage ist", () => {
    expect(isWaitingOn({ reviews: [review(1, "alice", "request_review")], requestedTeams: [] }, viewer)).toBe(true);
    // Ein Kommentar erledigt die Anfrage nicht (GetReviewsByIssueID zählt ihn nicht)
    expect(
      isWaitingOn(
        { reviews: [review(1, "alice", "request_review"), review(2, "alice", "commented")], requestedTeams: [] },
        viewer,
      ),
    ).toBe(true);
  });

  it("nicht mehr nach Zustimmung oder für andere", () => {
    expect(
      isWaitingOn(
        { reviews: [review(1, "alice", "request_review"), review(2, "alice", "approved")], requestedTeams: [] },
        viewer,
      ),
    ).toBe(false);
    expect(isWaitingOn({ reviews: [review(1, "bob", "request_review")], requestedTeams: [] }, viewer)).toBe(false);
  });

  it("über ein angefragtes Team der Person, nie ohne Anmeldung", () => {
    expect(isWaitingOn({ reviews: [], requestedTeams: [3, 7] }, viewer)).toBe(true);
    expect(isWaitingOn({ reviews: [], requestedTeams: [3] }, viewer)).toBe(false);
    expect(isWaitingOn({ reviews: [review(1, "alice", "request_review")], requestedTeams: [7] }, null)).toBe(false);
  });
});

describe("matchesPullFilter", () => {
  it("ohne Filter alles, sonst nach Zustand", () => {
    const broken = { ...ready, checks: "failure" } as const;
    const waiting = { ...ready, review: "none", approvals: 0, waitingOnViewer: true } as const;
    const pulls = [ready, broken, waiting];
    expect(pulls.filter((pull) => matchesPullFilter(pull, ""))).toEqual(pulls);
    expect(pulls.filter((pull) => matchesPullFilter(pull, "ready"))).toEqual([ready]);
    expect(pulls.filter((pull) => matchesPullFilter(pull, "broken"))).toEqual([broken]);
    expect(pulls.filter((pull) => matchesPullFilter(pull, "waiting"))).toEqual([waiting]);
  });
});

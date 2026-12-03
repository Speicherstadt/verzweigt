import { describe, expect, it } from "vitest";
import { latestReviews, quickApproval, reviewVerdict } from "./reviews.ts";
import type { Review } from "./types.ts";

const review = (id: number, login: string, state: Review["state"], dismissed = false): Review => ({
  id,
  author: { login, avatar: "" },
  state,
  stale: false,
  dismissed,
  official: true,
  submittedAt: "",
});

describe("latestReviews", () => {
  it("lässt eine Anforderung von Änderungen stehen, wenn danach nur kommentiert wurde", () => {
    expect(latestReviews([review(1, "bob", "changes_requested"), review(2, "bob", "commented")])).toEqual([
      review(1, "bob", "changes_requested"),
    ]);
  });

  it("nimmt das letzte entscheidende Review und zeigt reine Kommentatoren", () => {
    const result = latestReviews([
      review(1, "bob", "changes_requested"),
      review(2, "bob", "approved"),
      review(3, "carol", "commented"),
      review(4, "carol", "commented"),
    ]);
    expect(result.map((r) => r.id)).toEqual([2, 4]);
  });

  it("übergeht verworfene Reviews und Team-Anfragen ohne Login", () => {
    expect(latestReviews([review(1, "bob", "approved", true), review(2, "", "request_review")])).toEqual([]);
  });
});

describe("reviewVerdict", () => {
  it("trennt Zustimmung und angeforderte Änderungen", () => {
    expect(
      reviewVerdict([
        review(1, "bob", "approved"),
        review(2, "carol", "changes_requested"),
        review(3, "carol", "commented"),
      ]),
    ).toEqual({ changesRequested: ["carol"], approved: ["bob"] });
  });
});

describe("quickApproval", () => {
  const issue = { author: { login: "admin", avatar: "" }, state: "open" as const, merged: false };
  const page = (change: Partial<Parameters<typeof quickApproval>[0]> = {}) => ({
    issue,
    reviews: [],
    canTriage: true,
    ...change,
  });

  it("bietet den Knopf mit Schreibrecht am offenen, fremden Pull Request an", () => {
    expect(quickApproval(page(), "bob")).toBe("offer");
  });

  it("zeigt ihn nicht ohne Anmeldung, am eigenen Pull Request und ohne Schreibrecht", () => {
    expect(quickApproval(page(), null)).toBe("hidden");
    expect(quickApproval(page(), "admin")).toBe("hidden");
    expect(quickApproval(page({ canTriage: false }), "bob")).toBe("hidden");
  });

  it("zeigt ihn nicht an geschlossenen und gemergten Pull Requests", () => {
    expect(quickApproval(page({ issue: { ...issue, state: "closed" } }), "bob")).toBe("hidden");
    expect(quickApproval(page({ issue: { ...issue, state: "closed", merged: true } }), "bob")).toBe("hidden");
  });

  it("zeigt die eigene Zustimmung statt des Knopfs, auch nach einem späteren Kommentar", () => {
    const reviews = [review(1, "bob", "approved"), review(2, "bob", "commented"), review(3, "carol", "approved")];
    expect(quickApproval(page({ reviews }), "bob")).toBe("approved");
  });

  it("bietet ihn wieder an nach angeforderten Änderungen, veralteter oder verworfener Zustimmung", () => {
    expect(
      quickApproval(page({ reviews: [review(1, "bob", "approved"), review(2, "bob", "changes_requested")] }), "bob"),
    ).toBe("offer");
    expect(quickApproval(page({ reviews: [{ ...review(1, "bob", "approved"), stale: true }] }), "bob")).toBe("offer");
    expect(quickApproval(page({ reviews: [review(1, "bob", "approved", true)] }), "bob")).toBe("offer");
  });
});

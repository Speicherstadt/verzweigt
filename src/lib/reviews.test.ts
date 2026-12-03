import { describe, expect, it } from "vitest";
import { latestReviews, reviewVerdict } from "./reviews.ts";
import type { Review } from "./types.ts";

const review = (id: number, login: string, state: Review["state"], dismissed = false): Review => ({
  id,
  author: { login, avatar: "" },
  state,
  stale: false,
  dismissed,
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

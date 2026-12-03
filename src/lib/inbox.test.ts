import { describe, expect, it } from "vitest";
import { groupFlags, moveSelection, ownerChoices } from "./inbox.ts";

describe("groupFlags", () => {
  it("maps each group to the search switch of Forgejo", () => {
    expect(groupFlags("review")).toEqual({ review_requested: true });
    expect(groupFlags("created")).toEqual({ created: true });
    expect(groupFlags("all")).toEqual({});
  });
});

describe("ownerChoices", () => {
  it("puts the viewer first, then every other owner once and sorted", () => {
    expect(ownerChoices("alice", ["workshop", "acme"], ["acme", "alice", "bob"], "")).toEqual([
      "alice",
      "acme",
      "bob",
      "workshop",
    ]);
  });

  it("keeps the chosen owner even when no row or organization names it", () => {
    expect(ownerChoices("alice", [], [], "zeta")).toEqual(["alice", "zeta"]);
  });
});

describe("moveSelection", () => {
  it("starts at the top with j and at the bottom with k", () => {
    expect(moveSelection(-1, 1, 3)).toBe(0);
    expect(moveSelection(-1, -1, 3)).toBe(2);
  });

  it("moves by one and stops at the ends", () => {
    expect(moveSelection(0, 1, 3)).toBe(1);
    expect(moveSelection(2, 1, 3)).toBe(2);
    expect(moveSelection(0, -1, 3)).toBe(0);
  });

  it("selects nothing in an empty list", () => {
    expect(moveSelection(-1, 1, 0)).toBe(-1);
  });
});

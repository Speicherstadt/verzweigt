import { describe, expect, it } from "vitest";
import { groupFlags, listKey, moveSelection, ownerChoices } from "./inbox.ts";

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

describe("listKey", () => {
  const key = (value: string, extra: Partial<Parameters<typeof listKey>[0]> = {}) =>
    listKey({ key: value, ctrlKey: false, metaKey: false, altKey: false, ignored: false, ...extra });

  it("maps j, k, o and ?", () => {
    expect(key("j")).toBe("next");
    expect(key("k")).toBe("previous");
    expect(key("o")).toBe("external");
    expect(key("?")).toBe("help");
    expect(key("x")).toBeNull();
  });

  it("leaves fields, dialogs and modified keys alone", () => {
    expect(key("j", { ignored: true })).toBeNull();
    expect(key("k", { metaKey: true })).toBeNull();
    expect(key("k", { ctrlKey: true })).toBeNull();
    expect(key("o", { altKey: true })).toBeNull();
    expect(key("J")).toBeNull();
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

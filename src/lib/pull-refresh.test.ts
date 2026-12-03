import { describe, expect, it } from "vitest";
import { pullIsSettling } from "./pull-refresh.ts";

const by = { login: "alice", avatar: "" };
const ready = {
  issue: { state: "open" as const, merged: false, mergeable: true, draft: false },
  checks: { state: "success" as const, items: [] },
  autoMerge: null,
};

describe("pullIsSettling", () => {
  it("lädt nicht nach, wenn sich nichts von selbst ändert", () => {
    expect(pullIsSettling(ready)).toBe(false);
    expect(pullIsSettling({ ...ready, checks: { state: "", items: [] } })).toBe(false);
    expect(pullIsSettling({ ...ready, checks: { state: "failure", items: [] } })).toBe(false);
  });

  it("lädt nach bei laufenden Prüfungen, wartendem Auto-Merge oder laufender Konfliktprüfung", () => {
    expect(pullIsSettling({ ...ready, checks: { state: "pending", items: [] } })).toBe(true);
    expect(pullIsSettling({ ...ready, autoMerge: { by, at: "" } })).toBe(true);
    expect(pullIsSettling({ ...ready, issue: { ...ready.issue, mergeable: false } })).toBe(true);
  });

  it("Entwürfe sind nie mergeable, geschlossene und gemergte ändern sich nicht von selbst", () => {
    expect(pullIsSettling({ ...ready, issue: { ...ready.issue, mergeable: false, draft: true } })).toBe(false);
    const pending = { ...ready, checks: { state: "pending" as const, items: [] } };
    expect(pullIsSettling({ ...pending, issue: { ...ready.issue, state: "closed" } })).toBe(false);
    expect(pullIsSettling({ ...pending, issue: { ...ready.issue, merged: true } })).toBe(false);
  });
});

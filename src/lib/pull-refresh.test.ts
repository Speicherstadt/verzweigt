import { describe, expect, it } from "vitest";
import { CHECKING_MS, pullRefresh } from "./pull-refresh.ts";

const by = { login: "alice", avatar: "" };
const ready = {
  issue: {
    state: "open" as const,
    merged: false,
    mergeable: true,
    draft: false,
    head: { sha: "h1" },
    base: { sha: "b1" },
  },
  checks: { state: "success" as const, items: [] },
  autoMerge: null,
};
const unmergeable = { ...ready, issue: { ...ready.issue, mergeable: false } };
const settling = (page: Parameters<typeof pullRefresh>[0]) => pullRefresh(page, null, 0).settling;

describe("pullRefresh", () => {
  it("lädt nicht nach, wenn sich nichts von selbst ändert", () => {
    expect(settling(ready)).toBe(false);
    expect(settling({ ...ready, checks: { state: "", items: [] } })).toBe(false);
    expect(settling({ ...ready, checks: { state: "failure", items: [] } })).toBe(false);
  });

  it("lädt nach bei laufenden Prüfungen, wartendem Auto-Merge oder laufender Konfliktprüfung", () => {
    expect(settling({ ...ready, checks: { state: "pending", items: [] } })).toBe(true);
    expect(settling({ ...ready, autoMerge: { by, at: "" } })).toBe(true);
    expect(settling(unmergeable)).toBe(true);
  });

  it("Entwürfe sind nie mergeable, geschlossene und gemergte ändern sich nicht von selbst", () => {
    expect(settling({ ...ready, issue: { ...unmergeable.issue, draft: true } })).toBe(false);
    const pending = { ...ready, checks: { state: "pending" as const, items: [] } };
    expect(settling({ ...pending, issue: { ...ready.issue, state: "closed" } })).toBe(false);
    expect(settling({ ...pending, issue: { ...ready.issue, merged: true } })).toBe(false);
  });

  it("bei mergeable: false nur eine Minute je Stand von Kopf und Ziel: ein Konflikt bleibt, eine Prüfung nicht", () => {
    const first = pullRefresh(unmergeable, null, 1_000);
    expect(first).toEqual({ settling: true, unmergeable: { heads: "h1…b1", since: 1_000 } });
    expect(pullRefresh(unmergeable, first.unmergeable, 1_000 + 59_999).settling).toBe(true);
    const later = pullRefresh(unmergeable, first.unmergeable, 1_000 + 60_000);
    expect(later).toEqual({ settling: false, unmergeable: { heads: "h1…b1", since: 1_000 } });
    expect(CHECKING_MS).toBe(60_000);

    // Ein neuer Commit im Branch oder im Ziel stößt eine neue Prüfung an: wieder eine Minute
    const pushed = { ...unmergeable, issue: { ...unmergeable.issue, base: { sha: "b2" } } };
    expect(pullRefresh(pushed, later.unmergeable, 90_000)).toEqual({
      settling: true,
      unmergeable: { heads: "h1…b2", since: 90_000 },
    });
    // Wieder mergeable: der Zeitpunkt fällt weg
    expect(pullRefresh(ready, later.unmergeable, 90_000).unmergeable).toBeNull();
  });

  it("Prüfungen und Auto-Merge laden nach der Minute weiter nach", () => {
    const since = { heads: "h1…b1", since: 0 };
    const pending = { ...unmergeable, checks: { state: "pending" as const, items: [] } };
    expect(pullRefresh(pending, since, 120_000).settling).toBe(true);
    expect(pullRefresh({ ...unmergeable, autoMerge: { by, at: "" } }, since, 120_000).settling).toBe(true);
  });
});

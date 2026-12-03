import { describe, expect, it } from "vitest";
import { pushContent, toTimelineItem } from "./issues.ts";
import { mergeFailure, mergeStyles, toChecks, toReview, toThreads } from "./pulls.ts";

const user = { login: "alice", login_name: "", avatar_url: "" };

describe("toThreads", () => {
  it("gruppiert nach Review, Datei, Seite und Zeile wie Forgejo", () => {
    const threads = toThreads([
      { id: 1, pull_request_review_id: 7, path: "a.ts", position: 3, body: "one", user },
      { id: 2, pull_request_review_id: 7, path: "a.ts", position: 3, body: "two", user },
      { id: 3, pull_request_review_id: 8, path: "a.ts", position: 3, body: "other review" },
      { id: 4, pull_request_review_id: 7, path: "a.ts", original_position: 3, body: "old side" },
    ]);
    expect(threads.map((thread) => [thread.id, thread.side, thread.line, thread.comments.length])).toEqual([
      [1, "new", 3, 2],
      [3, "new", 3, 1],
      [4, "old", 3, 1],
    ]);
  });

  it("zeigt einen Bereich an seiner letzten Zeile und merkt, wer erledigt hat", () => {
    const [thread] = toThreads([
      { id: 1, pull_request_review_id: 1, path: "b", position: 10, extra_lines_count: 2, resolver: user },
    ]);
    expect(thread).toMatchObject({ line: 12, resolvedBy: { login: "alice" } });
  });
});

describe("toReview", () => {
  it("übersetzt den Zustand und lässt Entwürfe weg", () => {
    expect(toReview({ id: 1, state: "REQUEST_CHANGES", user })).toMatchObject({ state: "changes_requested" });
    expect(toReview({ id: 2, state: "PENDING", user })).toBeNull();
  });
});

describe("toChecks", () => {
  it("ohne Status leer, Links nur mit http(s)", () => {
    expect(toChecks(null)).toEqual({ state: "", items: [] });
    const checks = toChecks({
      state: "failure",
      statuses: [
        { context: "ci / test", status: "failure", target_url: "javascript:alert(1)" },
        { context: "ci / lint", status: "success", target_url: "https://ci.example.org/1" },
      ],
    });
    expect(checks.state).toBe("failure");
    expect(checks.items.map((item) => item.url)).toEqual(["", "https://ci.example.org/1"]);
  });
});

describe("mergeStyles", () => {
  it("nur erlaubte Varianten, Voreinstellung nur, wenn erlaubt", () => {
    expect(mergeStyles({ allow_merge_commits: true, allow_squash_merge: true, default_merge_style: "squash" })).toEqual(
      { styles: ["merge", "squash"], preferred: "squash" },
    );
    expect(mergeStyles({ allow_rebase: true, default_merge_style: "merge" })).toEqual({
      styles: ["rebase"],
      preferred: "rebase",
    });
  });
});

describe("mergeFailure", () => {
  it("erkennt die Gründe an Status und Text von Forgejo", () => {
    expect(mergeFailure(405, '{"message":"Please try again later"}')).toBe("conflict");
    expect(mergeFailure(405, "Work in progress PRs cannot be merged")).toBe("draft");
    expect(mergeFailure(405, "User not allowed to merge PR")).toBe("not_allowed");
    expect(mergeFailure(405, "PR is not ready to be merged")).toBe("blocked");
    expect(mergeFailure(409, "head out of date")).toBe("outdated");
    expect(mergeFailure(500, "")).toBe("unknown");
  });
});

describe("Timeline eines Pull Requests", () => {
  it("liest Pushs aus dem JSON im Text", () => {
    expect(pushContent('{"is_force_push":true,"commit_ids":["a","b"]}')).toEqual({
      commits: ["a", "b"],
      forcePush: true,
    });
    expect(pushContent("kein JSON")).toEqual({ commits: [], forcePush: false });
  });

  it("übersetzt Reviews mit Text und Merges", () => {
    expect(toTimelineItem({ id: 1, type: "review", review_id: 9, body: "LGTM", user })).toMatchObject({
      kind: "review",
      reviewId: 9,
      body: "LGTM",
    });
    expect(toTimelineItem({ id: 2, type: "merge_pull", user })).toMatchObject({ kind: "merge" });
    expect(toTimelineItem({ id: 3, type: "code", user })).toBeNull();
  });
});

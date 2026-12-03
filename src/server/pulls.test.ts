import { describe, expect, it } from "vitest";
import { pushContent, toTimelineItem } from "./issues.ts";
import {
  mergeFailure,
  mergeIsPending,
  mergeStyles,
  retrying,
  toBranch,
  toChecks,
  toPullSummary,
  toReview,
  toThreads,
} from "./pulls.ts";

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
    expect(mergeFailure(405, '{"message":"not allowed to merge [reason: Does not have enough approvals]"}')).toBe(
      "blocked",
    );
    expect(mergeFailure(405, '{"message":"","url":"http://localhost/api/swagger"}')).toBe("already_merged");
    expect(mergeFailure(403, '{"message":"the head branch is protected"}')).toBe("branch_kept");
    expect(mergeFailure(409, "head out of date")).toBe("outdated");
    expect(mergeFailure(500, "")).toBe("unknown");
  });

  it("erkennt Konflikte beim Merge selbst (409 mit ErrRebaseConflicts/ErrMergeConflicts als JSON)", () => {
    // Echte Antwort von Forgejo 17.0.2 auf POST …/merge mit Do "rebase": Der Pull Request war mergeable (der
    // Drei-Wege-Test ist sauber), aber ein einzelner Commit lässt sich nicht rebasen. MergePullRequest in
    // routers/api/v1/repo/pull.go schickt dann ctx.JSON(http.StatusConflict, conflictError), ohne `message`.
    const rebase =
      '{"Style":"rebase","CommitSHA":"136bda99d8678838d899be63b7ae54c57a281fb3","StdOut":"Auto-merging notes/rb.txt\\nCONFLICT (content): Merge conflict in notes/rb.txt\\n","StdErr":"Rebasing (1/2)\\rerror: could not apply 136bda9... c1\\n","Err":{"Stderr":null}}';
    expect(mergeFailure(409, rebase)).toBe("conflict");
    const merge = '{"Style":"merge","StdOut":"CONFLICT (content): Merge conflict in a.txt\\n","StdErr":"","Err":{}}';
    expect(mergeFailure(409, merge)).toBe("conflict");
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

describe("toThreads: Zeile aus dem Ausschnitt", () => {
  it("nimmt die letzte Zeile des diff_hunk statt der Position im per Blame gefundenen Commit", () => {
    // Echte Antwort von Forgejo 17.0.2: Kontextzeile 6 am Kopf, Blame findet sie als Zeile 5 im Basis-Commit
    const [thread] = toThreads([
      {
        id: 1,
        pull_request_review_id: 1,
        path: "src/main.ts",
        position: 5,
        diff_hunk:
          "@@ -4,2 +4,3 @@\n export function main() {\n+  const name = process.argv[2];\n   const result = add(20, 22);",
      },
    ]);
    expect(thread).toMatchObject({ side: "new", line: 6 });
  });

  it("die alte Seite zählt ohne die eingefügten Zeilen", () => {
    const [thread] = toThreads([
      { id: 1, pull_request_review_id: 1, path: "a", original_position: 9, diff_hunk: "@@ -3,3 +3,2 @@\n a\n-b\n c" },
    ]);
    expect(thread).toMatchObject({ side: "old", line: 5 });
  });
});

describe("toBranch", () => {
  it("nimmt bei gelöschtem Branch den Namen aus label und verlinkt nicht", () => {
    const repo = { name: "showcase", owner: user };
    expect(toBranch({ label: "p2", ref: "refs/pull/2/head", sha: "abc", repo })).toEqual({
      owner: "alice",
      repo: "showcase",
      ref: "p2",
      sha: "abc",
      exists: false,
    });
    expect(toBranch({ label: "main", ref: "main", sha: "abc", repo }).exists).toBe(true);
    expect(toBranch({ label: "x", ref: "x", sha: "abc" }).exists).toBe(false);
  });
});

describe("mergeIsPending", () => {
  it("erkennt nur die Antwort, solange Forgejo prüft", () => {
    expect(mergeIsPending(405, '{"message":"Please try again later"}')).toBe(true);
    expect(mergeIsPending(405, "User not allowed to merge PR")).toBe(false);
    expect(mergeIsPending(409, '{"message":"Please try again later"}')).toBe(false);
  });
});

describe("retrying", () => {
  const wait = async () => {};
  it("versucht erneut, bis es gelingt", async () => {
    const results = ["pending", "pending", "ok"];
    let calls = 0;
    const result = await retrying(
      async () => results[calls++],
      (r) => r === "pending",
      { tries: 5, wait },
    );
    expect(result).toBe("ok");
    expect(calls).toBe(3);
  });
  it("hört nach der Zahl der Versuche auf und liefert das letzte Ergebnis", async () => {
    let calls = 0;
    const result = await retrying(
      async () => `pending ${++calls}`,
      () => true,
      { tries: 3, wait },
    );
    expect(result).toBe("pending 3");
  });
  it("versucht nicht erneut, wenn das erste Ergebnis passt", async () => {
    let calls = 0;
    await retrying(
      async () => ++calls,
      () => false,
      { tries: 3, wait },
    );
    expect(calls).toBe(1);
  });
});

describe("toPullSummary", () => {
  const path = { owner: "acme", repo: "app" };
  const pull = {
    number: 9,
    title: "WIP: Add retry",
    state: "open" as const,
    user,
    draft: true,
    mergeable: false,
    additions: 12,
    deletions: 3,
    changed_files: 2,
    requested_reviewers_teams: [{ id: 7 }],
  };

  it("übernimmt Entwurf, Konflikt-Flag und Größe; ohne Details keine Prüfungen und Reviews", () => {
    expect(toPullSummary(path, pull, null, { login: "bob", teams: [7] })).toMatchObject({
      owner: "acme",
      number: 9,
      isPull: true,
      draft: true,
      mergeable: false,
      checks: "",
      review: "none",
      approvals: 0,
      requiredApprovals: 0,
      waitingOnViewer: false,
      additions: 12,
      deletions: 3,
      changedFiles: 2,
    });
  });

  it("wertet Prüfungen, Reviews und Team-Anfragen aus", () => {
    const approval = toReview({ id: 1, state: "APPROVED", user, official: true });
    const summary = toPullSummary(
      path,
      pull,
      { checks: "success", reviews: approval ? [approval] : [], requiredApprovals: 2 },
      { login: "bob", teams: [7] },
    );
    expect(summary).toMatchObject({
      checks: "success",
      review: "approved",
      approvals: 1,
      requiredApprovals: 2,
      waitingOnViewer: true,
    });
  });

  it("wartet nicht auf die Autorin, auch wenn ihr Team angefragt ist", () => {
    // Forgejo lässt eigene Pull Requests aus „Review angefragt“ heraus (`issue.poster_id <> ?` in
    // applyReviewRequestedCondition, models/issues/issue_search.go); zustimmen darf sie ohnehin nicht
    const summary = toPullSummary(
      path,
      pull,
      { checks: "", reviews: [], requiredApprovals: 0 },
      { login: "alice", teams: [7] },
    );
    expect(summary.waitingOnViewer).toBe(false);
  });
});

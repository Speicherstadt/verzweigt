import { describe, expect, it } from "vitest";
import { mergeFailure, mergeIsPending, mergeStyles, retrying } from "./merge.ts";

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

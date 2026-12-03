import { describe, expect, it } from "vitest";
import type { TimelineItem } from "../lib/types.ts";
import {
  cancelAutoMergeFailure,
  isBehind,
  mergeFailure,
  mergeIsPending,
  mergeStyles,
  retrying,
  scheduledAutoMerge,
  updateFailure,
  updateStyles,
} from "./merge.ts";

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

describe("Auto-Merge und Branch aktualisieren", () => {
  const alice = { login: "alice", avatar: "" };
  const event = (added: boolean, id: number) => ({
    id,
    kind: "auto_merge" as const,
    actor: alice,
    createdAt: `2026-12-0${id}T10:00:00Z`,
    added,
  });

  it("mergeFailure erkennt einen schon geplanten Auto-Merge (409, ErrAlreadyScheduledToAutoMerge)", () => {
    const body =
      '{"message":"pull request is already scheduled to auto merge when checks succeed [pull_id: 12]","url":"x"}';
    expect(mergeFailure(409, body)).toBe("already_scheduled");
  });

  it("der letzte Eintrag der Timeline entscheidet, ob ein Auto-Merge geplant ist", () => {
    // Nur die Felder, die scheduledAutoMerge liest
    const timeline = (items: ReturnType<typeof event>[]) => items as unknown as TimelineItem[];
    expect(scheduledAutoMerge(timeline([]))).toBeNull();
    expect(scheduledAutoMerge(timeline([event(true, 1)]))).toEqual({ by: alice, at: "2026-12-01T10:00:00Z" });
    expect(scheduledAutoMerge(timeline([event(true, 1), event(false, 2)]))).toBeNull();
    expect(scheduledAutoMerge(timeline([event(true, 1), event(false, 2), event(true, 3)]))?.at).toBe(
      "2026-12-03T10:00:00Z",
    );
  });

  it("isBehind vergleicht die Merge-Basis mit der Spitze des Ziel-Branches", () => {
    expect(isBehind({ base: { sha: "aaa" }, merge_base: "aaa" })).toBe(false);
    expect(isBehind({ base: { sha: "bbb" }, merge_base: "aaa" })).toBe(true);
    // Ohne Merge-Basis (noch nicht geprüft) oder ohne Ziel-Branch kein Hinweis
    expect(isBehind({ base: { sha: "bbb" }, merge_base: "" })).toBe(false);
    expect(isBehind({ merge_base: "aaa" })).toBe(false);
  });

  it("updateStyles bietet Rebase nur, wenn das Repo es erlaubt und der Branch im selben Repo liegt", () => {
    expect(updateStyles({ allow_rebase_update: true, default_update_style: "rebase" }, true)).toEqual({
      styles: ["merge", "rebase"],
      preferred: "rebase",
    });
    expect(updateStyles({ allow_rebase_update: true, default_update_style: "rebase" }, false)).toEqual({
      styles: ["merge"],
      preferred: "merge",
    });
    expect(updateStyles({ allow_rebase_update: false, default_update_style: "merge" }, true).styles).toEqual(["merge"]);
  });

  it("updateFailure: Rechte, Konflikte, geschlossen", () => {
    expect(updateFailure(403)).toBe("not_allowed");
    expect(updateFailure(409)).toBe("conflict");
    expect(updateFailure(422)).toBe("closed");
    expect(updateFailure(500)).toBe("unknown");
  });

  it("cancelAutoMergeFailure: nichts geplant, fremder Plan ohne Recht", () => {
    expect(cancelAutoMergeFailure(404)).toBe("not_scheduled");
    expect(cancelAutoMergeFailure(403)).toBe("not_allowed");
    expect(cancelAutoMergeFailure(500)).toBe("unknown");
  });
});

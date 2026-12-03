import { describe, expect, test } from "vitest";
import { compareSplat, createPullFailure, isForkHead, netFiles, parseBasehead } from "./compare.ts";

describe("parseBasehead", () => {
  test("drei Punkte trennen Basis und Kopf, Branches mit Schrägstrich bleiben ganz", () => {
    expect(parseBasehead("main...feature/greeting", "main")).toEqual({ base: "main", head: "feature/greeting" });
    expect(parseBasehead("release/1.0...fix/a", "main")).toEqual({ base: "release/1.0", head: "fix/a" });
  });

  test("zwei Punkte wie in Forgejo", () => {
    expect(parseBasehead("develop..topic", "main")).toEqual({ base: "develop", head: "topic" });
  });

  test("nur ein Kopf vergleicht mit dem Standard-Branch, ohne Splat beide Standard", () => {
    expect(parseBasehead("topic", "main")).toEqual({ base: "main", head: "topic" });
    expect(parseBasehead("", "trunk")).toEqual({ base: "trunk", head: "trunk" });
  });

  test("hin und zurück", () => {
    expect(parseBasehead(compareSplat("a/b", "c/d"), "main")).toEqual({ base: "a/b", head: "c/d" });
  });
});

test("Kopf aus einem Fork", () => {
  expect(isForkHead("bob:topic")).toBe(true);
  expect(isForkHead("topic")).toBe(false);
});

describe("netFiles", () => {
  const commit = (...files: [string, string][]) => ({
    files: files.map(([filename, status]) => ({ filename, status })),
  });

  test("Zustand aus erstem und letztem Commit, sortiert nach Pfad", () => {
    // neueste zuerst wie in der Antwort von Forgejo
    const files = netFiles([
      commit(["new.ts", "modified"], ["old.ts", "removed"]),
      commit(["new.ts", "added"], ["src/a.ts", "modified"]),
    ]);
    expect(files).toEqual([
      { path: "new.ts", status: "added" },
      { path: "old.ts", status: "deleted" },
      { path: "src/a.ts", status: "modified" },
    ]);
  });

  test("angelegt und wieder gelöscht fällt heraus, gelöscht und neu angelegt ist geändert", () => {
    const files = netFiles([
      commit(["tmp.txt", "removed"], ["back.txt", "added"]),
      commit(["tmp.txt", "added"], ["back.txt", "removed"]),
    ]);
    expect(files).toEqual([{ path: "back.txt", status: "modified" }]);
  });

  test("ohne Commits keine Dateien", () => {
    expect(netFiles([])).toEqual([]);
  });
});

describe("createPullFailure", () => {
  test("409 nennt den offenen Pull Request", () => {
    const message =
      "pull request already exists for these targets [id: 1, issue_id: 4, head_repo_id: 2, base_repo_id: 2, head_branch: a, base_branch: main]";
    expect(createPullFailure(409, message)).toEqual({ reason: "exists", number: 4 });
    expect(createPullFailure(409, "")).toEqual({ reason: "exists", number: null });
  });

  test("422 bei gleichen Branches, sonst ungültig", () => {
    expect(createPullFailure(422, "Invalid PullRequest: There are no changes between the head and the base")).toEqual({
      reason: "no_changes",
    });
    expect(createPullFailure(422, "Assignee does not exist")).toEqual({ reason: "invalid" });
  });

  test("übrige Status", () => {
    expect(createPullFailure(404, "")).toEqual({ reason: "not_found" });
    expect(createPullFailure(403, "")).toEqual({ reason: "forbidden" });
    expect(createPullFailure(500, "")).toEqual({ reason: "unknown" });
  });
});

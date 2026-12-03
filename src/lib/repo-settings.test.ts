import { describe, expect, it } from "vitest";
import { changedOptions, EMPTY_BRANCH_RULE, mergeProblem, parseList, toRuleInput } from "./repo-settings.ts";
import type { RepoOptions } from "./settings-types.ts";

const SAVED: RepoOptions = {
  description: "Old",
  website: "",
  private: false,
  template: false,
  defaultBranch: "main",
  hasIssues: true,
  hasPulls: true,
  hasWiki: false,
  hasReleases: true,
  hasProjects: false,
  hasPackages: false,
  hasActions: false,
  allowMerge: true,
  allowRebase: true,
  allowRebaseMerge: true,
  allowSquash: true,
  allowFastForwardOnly: false,
  allowRebaseUpdate: true,
  defaultMergeStyle: "merge",
  defaultUpdateStyle: "merge",
  defaultDeleteBranchAfterMerge: false,
  defaultAllowMaintainerEdit: false,
  ignoreWhitespaceConflicts: false,
};

describe("changedOptions", () => {
  it("returns only the fields that differ from the saved state", () => {
    expect(changedOptions(SAVED, { description: "New", website: "", private: false })).toEqual({ description: "New" });
  });

  it("leaves untouched units out, so an external tracker is never switched", () => {
    expect(changedOptions(SAVED, { hasIssues: true, hasWiki: true })).toEqual({ hasWiki: true });
    expect(changedOptions(SAVED, { hasIssues: true })).toEqual({});
  });
});

describe("mergeProblem", () => {
  const merge = {
    allowMerge: true,
    allowRebase: false,
    allowRebaseMerge: false,
    allowSquash: true,
    allowFastForwardOnly: false,
    defaultMergeStyle: "squash" as const,
  };

  it("accepts a default that is allowed", () => {
    expect(mergeProblem(merge)).toBeNull();
  });

  it("needs at least one allowed style", () => {
    expect(mergeProblem({ ...merge, allowMerge: false, allowSquash: false })).toBe("none_allowed");
  });

  it("needs the default to be allowed", () => {
    expect(mergeProblem({ ...merge, defaultMergeStyle: "rebase" })).toBe("default_not_allowed");
  });
});

describe("parseList", () => {
  it("splits on commas and new lines, trims and drops empty and repeated names", () => {
    expect(parseList(" alice, bob\n\ncarol ,alice,")).toEqual(["alice", "bob", "carol"]);
    expect(parseList("")).toEqual([]);
  });
});

describe("toRuleInput", () => {
  it("keeps only the editable fields of a saved rule", () => {
    const rule = { ...EMPTY_BRANCH_RULE, requiredApprovals: 2, name: "main", pushTeams: ["core"], updatedAt: "x" };
    expect(toRuleInput(rule)).toEqual({ ...EMPTY_BRANCH_RULE, requiredApprovals: 2 });
  });
});

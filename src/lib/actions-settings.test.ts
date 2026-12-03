import { describe, expect, it } from "vitest";
import { actionsNameProblem, actionsScopeKey } from "./actions-settings.ts";

describe("actionsNameProblem", () => {
  it("allows letters, digits and underscores", () => {
    expect(actionsNameProblem("DEPLOY_TOKEN", "secret")).toBeNull();
    expect(actionsNameProblem("_private2", "variable")).toBeNull();
  });

  it("rejects what ValidateName rejects", () => {
    expect(actionsNameProblem("", "secret")).toBe("invalid");
    expect(actionsNameProblem("1TOKEN", "secret")).toBe("invalid");
    expect(actionsNameProblem("MY-TOKEN", "secret")).toBe("invalid");
    expect(actionsNameProblem("GITHUB_TOKEN", "secret")).toBe("reserved");
    expect(actionsNameProblem("forgejo_x", "variable")).toBe("reserved");
  });

  it("forbids CI only as a variable", () => {
    expect(actionsNameProblem("ci", "variable")).toBe("reserved");
    expect(actionsNameProblem("CI", "secret")).toBeNull();
  });
});

describe("actionsScopeKey", () => {
  it("puts repo settings under the repo's settings key", () => {
    expect(actionsScopeKey({ kind: "repo", owner: "acme", repo: "app" })).toEqual([
      "settings",
      "acme",
      "app",
      "actions",
    ]);
    expect(actionsScopeKey({ kind: "org", org: "acme" })).toEqual(["org-settings", "acme", "actions"]);
    expect(actionsScopeKey({ kind: "user" })).toEqual(["user-settings", "actions"]);
  });
});

import { describe, expect, it } from "vitest";
import { actionsBase, toActionRunner, toActionVariable } from "./actions-settings.ts";

describe("actionsBase", () => {
  it("builds the path for each level and encodes names", () => {
    expect(actionsBase({ kind: "repo", owner: "acme", repo: "my.app" })).toBe("/repos/acme/my.app/actions");
    expect(actionsBase({ kind: "org", org: "a b" })).toBe("/orgs/a%20b/actions");
    expect(actionsBase({ kind: "user" })).toBe("/user/actions");
  });
});

describe("toActionRunner", () => {
  const runner = { id: 7, name: "builder", status: "idle" as const, labels: ["docker"], owner_id: 0, repo_id: 0 };

  it("marks only runners of the level as own", () => {
    const repo = { kind: "repo", owner: "acme", repo: "app" } as const;
    expect(toActionRunner({ ...runner, repo_id: 3 }, repo).own).toBe(true);
    // Runner der Instanz, nur sichtbar
    expect(toActionRunner(runner, repo).own).toBe(false);
    expect(toActionRunner({ ...runner, owner_id: 2 }, { kind: "org", org: "acme" }).own).toBe(true);
    expect(toActionRunner(runner, { kind: "user" }).own).toBe(false);
  });

  it("falls back to offline for an unknown status", () => {
    const unknown = { ...runner, status: "weird" } as unknown as typeof runner;
    expect(toActionRunner(unknown, { kind: "user" }).status).toBe("offline");
    expect(toActionRunner(runner, { kind: "user" })).toMatchObject({ id: 7, labels: ["docker"], ephemeral: false });
  });
});

describe("toActionVariable", () => {
  it("takes the value from data", () => {
    expect(toActionVariable({ name: "REGION", data: "eu" })).toEqual({ name: "REGION", value: "eu" });
  });
});

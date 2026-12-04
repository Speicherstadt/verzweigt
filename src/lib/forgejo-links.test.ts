import { describe, expect, it } from "vitest";
import { forgejoUrl, rewriteForgejoLink } from "./forgejo-links.ts";

const F = "https://git.example.org";

describe("forgejoUrl", () => {
  it("maps every page to Forgejo's own URL", () => {
    expect(forgejoUrl(F, { kind: "explore" })).toBe(`${F}/explore/repos`);
    expect(forgejoUrl(F, { kind: "dashboard" })).toBe(`${F}/`);
    expect(forgejoUrl(F, { kind: "my-issues" })).toBe(`${F}/issues`);
    expect(forgejoUrl(F, { kind: "my-pulls" })).toBe(`${F}/pulls`);
    expect(forgejoUrl(F, { kind: "notifications" })).toBe(`${F}/notifications`);
    expect(forgejoUrl(F, { kind: "issues", owner: "acme", repo: "app" })).toBe(`${F}/acme/app/issues`);
    expect(forgejoUrl(F, { kind: "new-issue", owner: "acme", repo: "app" })).toBe(`${F}/acme/app/issues/new`);
    expect(forgejoUrl(F, { kind: "milestones", owner: "acme", repo: "app" })).toBe(`${F}/acme/app/milestones`);
    expect(forgejoUrl(F, { kind: "labels", owner: "acme", repo: "app" })).toBe(`${F}/acme/app/labels`);
    expect(forgejoUrl(F, { kind: "new-release", owner: "acme", repo: "app" })).toBe(`${F}/acme/app/releases/new`);
    expect(forgejoUrl(F, { kind: "edit-release", owner: "acme", repo: "app", tag: "release/v1 beta" })).toBe(
      `${F}/acme/app/releases/edit/release/v1%20beta`,
    );
    expect(forgejoUrl(F, { kind: "issue", owner: "acme", repo: "app", number: 7 })).toBe(`${F}/acme/app/issues/7`);
    expect(forgejoUrl(F, { kind: "owner", owner: "acme" })).toBe(`${F}/acme`);
    expect(forgejoUrl(F, { kind: "repo", owner: "acme", repo: "app" })).toBe(`${F}/acme/app`);
    expect(
      forgejoUrl(F, { kind: "tree", owner: "acme", repo: "app", ref: "feature/x", refKind: "branch", path: "src" }),
    ).toBe(`${F}/acme/app/src/branch/feature/x/src`);
    expect(
      forgejoUrl(F, { kind: "blob", owner: "acme", repo: "app", ref: "v1.0.0", refKind: "tag", path: "a b.md" }),
    ).toBe(`${F}/acme/app/src/tag/v1.0.0/a%20b.md`);
    expect(
      forgejoUrl(F, { kind: "commits", owner: "acme", repo: "app", ref: "main", refKind: "branch", path: "" }),
    ).toBe(`${F}/acme/app/commits/branch/main`);
    expect(forgejoUrl(F, { kind: "commit", owner: "acme", repo: "app", sha: "abc1234" })).toBe(
      `${F}/acme/app/commit/abc1234`,
    );
    expect(forgejoUrl(F, { kind: "releases", owner: "acme", repo: "app" })).toBe(`${F}/acme/app/releases`);
    expect(forgejoUrl(F, { kind: "branches", owner: "acme", repo: "app" })).toBe(`${F}/acme/app/branches`);
    expect(forgejoUrl(F, { kind: "compare", owner: "acme", repo: "app", base: "main", head: "feat/a b" })).toBe(
      `${F}/acme/app/compare/main...feat/a%20b`,
    );
  });

  it("maps the actions list with its filters and a run with its job", () => {
    expect(forgejoUrl(F, { kind: "actions", owner: "acme", repo: "app" })).toBe(`${F}/acme/app/actions`);
    expect(forgejoUrl(F, { kind: "actions", owner: "acme", repo: "app", workflow: "ci.yml", status: "failure" })).toBe(
      `${F}/acme/app/actions?workflow=ci.yml&status=2`,
    );
    // „unknown“ ist in Forgejo die 0 und heißt dort „alle“
    expect(forgejoUrl(F, { kind: "actions", owner: "acme", repo: "app", status: "unknown" })).toBe(
      `${F}/acme/app/actions`,
    );
    expect(forgejoUrl(F, { kind: "action-run", owner: "acme", repo: "app", number: 12 })).toBe(
      `${F}/acme/app/actions/runs/12`,
    );
    expect(forgejoUrl(F, { kind: "action-run", owner: "acme", repo: "app", number: 12, job: 0 })).toBe(
      `${F}/acme/app/actions/runs/12/jobs/0`,
    );
  });
});

describe("forgejoUrl for settings", () => {
  it("maps the settings and their sections", () => {
    expect(forgejoUrl(F, { kind: "settings", owner: "acme", repo: "app", section: "" })).toBe(`${F}/acme/app/settings`);
    expect(forgejoUrl(F, { kind: "settings", owner: "acme", repo: "app", section: "collaboration" })).toBe(
      `${F}/acme/app/settings/collaboration`,
    );
    expect(forgejoUrl(F, { kind: "settings", owner: "acme", repo: "app", section: "branches" })).toBe(
      `${F}/acme/app/settings/branches`,
    );
  });

  it("maps the settings of an organization and of the signed-in person", () => {
    expect(forgejoUrl(F, { kind: "org-settings", org: "acme", section: "actions" })).toBe(
      `${F}/org/acme/settings/actions`,
    );
    expect(forgejoUrl(F, { kind: "user-settings", section: "actions" })).toBe(`${F}/user/settings/actions`);
    expect(forgejoUrl(F, { kind: "user-settings", section: "" })).toBe(`${F}/user/settings`);
  });

  it("maps members and teams of an organization next to its settings", () => {
    expect(forgejoUrl(F, { kind: "org-members", org: "acme" })).toBe(`${F}/org/acme/members`);
    expect(forgejoUrl(F, { kind: "org-teams", org: "acme" })).toBe(`${F}/org/acme/teams`);
    expect(forgejoUrl(F, { kind: "org-teams", org: "acme", team: "Owners" })).toBe(`${F}/org/acme/teams/Owners`);
  });
});

describe("rewriteForgejoLink", () => {
  it("points files, folders and images at Verzweigt", () => {
    expect(rewriteForgejoLink("/acme/app/src/branch/main/docs/guide.md#setup", F)).toEqual({
      href: "/acme/app/blob/main/docs/guide.md#setup",
      internal: true,
    });
    expect(rewriteForgejoLink(`${F}/acme/app/media/branch/main/logo.png`, F)).toEqual({
      href: "/acme/app/raw/main/logo.png",
      internal: true,
    });
    expect(rewriteForgejoLink(`${F}/acme/app/src/branch/main/logo.png`, F, "image").href).toBe(
      "/acme/app/raw/main/logo.png",
    );
    expect(rewriteForgejoLink("/acme/app/raw/tag/v1/a.txt", F).href).toBe("/acme/app/raw/v1/a.txt");
    expect(rewriteForgejoLink("/acme/app/commit/abc1234", F).href).toBe("/acme/app/commit/abc1234");
  });

  it("keeps what Verzweigt cannot show at Forgejo", () => {
    expect(rewriteForgejoLink("/acme/app/issues/3", F)).toEqual({ href: `${F}/acme/app/issues/3`, internal: false });
    expect(rewriteForgejoLink("/acme", F)).toEqual({ href: `${F}/acme`, internal: false });
  });

  it("leaves external links and anchors alone", () => {
    expect(rewriteForgejoLink("https://example.com/x", F)).toEqual({ href: "https://example.com/x", internal: false });
    expect(rewriteForgejoLink("//evil.example/x", F).internal).toBe(false);
    expect(rewriteForgejoLink("#user-content-setup", F)).toEqual({ href: "#user-content-setup", internal: true });
  });
});

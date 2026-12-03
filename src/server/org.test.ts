import { describe, expect, it } from "vitest";
import { isOrgName, newTeamInput } from "../lib/org.ts";
import { orgDeleteFailure, toEditOrgOption, toOrgMember, toOrgOptions, toTeam, toTeamOption } from "./org.ts";
import { settingsFailure } from "./settings.ts";

describe("toOrgOptions", () => {
  it("reads the profile and falls back to public for an unknown visibility", () => {
    expect(toOrgOptions({ full_name: "Acme", visibility: "limited", repo_admin_change_team_access: true })).toEqual({
      fullName: "Acme",
      email: "",
      description: "",
      website: "",
      location: "",
      visibility: "limited",
      repoAdminChangeTeamAccess: true,
    });
    expect(toOrgOptions({ visibility: "secret" as never }).visibility).toBe("public");
  });
});

describe("toEditOrgOption", () => {
  it("sends only the changed fields, an empty email clears it", () => {
    expect(toEditOrgOption({ email: "", visibility: "private" })).toMatchObject({
      email: "",
      visibility: "private",
      full_name: undefined,
      website: undefined,
    });
  });
});

describe("toOrgMember", () => {
  it("marks public members and owners, case-insensitively", () => {
    const user = { login: "Alice", login_name: "", full_name: "Alice Example", avatar_url: "a.png" };
    expect(toOrgMember(user, new Set(["alice"]), new Set(["alice"]))).toEqual({
      login: "Alice",
      fullName: "Alice Example",
      avatar: "a.png",
      public: true,
      owner: true,
    });
    expect(toOrgMember(user, new Set(), null)).toMatchObject({ public: false, owner: null });
  });
});

describe("toTeam", () => {
  it("fills missing units with none and reads admin and owner as full access", () => {
    const team = toTeam({
      id: 3,
      name: "devs",
      permission: "read",
      units_map: { "repo.code": "write", "repo.issues": "read" },
      includes_all_repositories: true,
    });
    expect(team).toMatchObject({ id: 3, admin: false, allRepos: true, owners: false, canCreateRepos: false });
    expect(team.units["repo.code"]).toBe("write");
    expect(team.units["repo.wiki"]).toBe("none");
    expect(toTeam({ name: "Owners", permission: "owner", units_map: { "repo.code": "owner" } })).toMatchObject({
      admin: true,
      owners: true,
    });
  });
});

describe("toTeamOption", () => {
  it("sends every unit, permission read and external units at most read", () => {
    const input = newTeamInput();
    const option = toTeamOption({
      ...input,
      name: "devs",
      units: { ...input.units, "repo.ext_wiki": "write", "repo.actions": "write" },
    });
    expect(option.permission).toBe("read");
    expect(option.units_map).toMatchObject({
      "repo.code": "read",
      "repo.actions": "write",
      "repo.ext_wiki": "read",
      "repo.packages": "none",
    });
    expect(Object.keys(option.units_map ?? {})).toHaveLength(10);
  });

  it("leaves the units to Forgejo for an admin team", () => {
    const option = toTeamOption({ ...newTeamInput(), name: "admins", admin: true, allRepos: true });
    expect(option).toEqual({
      name: "admins",
      description: "",
      permission: "admin",
      includes_all_repositories: true,
      can_create_org_repo: false,
    });
  });
});

describe("settingsFailure for organizations", () => {
  it("recognizes the last owner and a taken team name behind a 500", () => {
    const body = (message: string) => JSON.stringify({ message });
    expect(settingsFailure(500, body("user is the last member of owner team [uid: 2]"))).toBe("last_owner");
    expect(settingsFailure(500, body("team already exists [org_id: 26, name: devs]"))).toBe("name_taken");
    expect(settingsFailure(500, body("something else"))).toBe("unknown");
  });
});

describe("orgDeleteFailure", () => {
  it("names repositories first, then packages", () => {
    expect(orgDeleteFailure(2, 1)).toBe("org_has_repos");
    expect(orgDeleteFailure(0, 1)).toBe("org_has_packages");
    expect(orgDeleteFailure(0, 0)).toBe("unknown");
    expect(orgDeleteFailure(-1, -1)).toBe("unknown");
  });
});

describe("isOrgName", () => {
  it("follows the username rules of Forgejo", () => {
    expect(isOrgName("acme")).toBe(true);
    expect(isOrgName("acme.labs-2_x")).toBe(true);
    expect(isOrgName("-acme")).toBe(false);
    expect(isOrgName("acme-")).toBe(false);
    expect(isOrgName("ac--me")).toBe(false);
    expect(isOrgName("ac me")).toBe(false);
    expect(isOrgName("a".repeat(41))).toBe(false);
  });
});

describe("settingsFailure when renaming an organization", () => {
  // RenameOrg in routers/api/v1/org/org.go antwortet mit 422 und der Meldung des Fehlers aus models/user und models/db
  it("maps a taken and a forbidden name", () => {
    const body = (message: string) => JSON.stringify({ message });
    expect(settingsFailure(422, body("user already exists [name: acme]"))).toBe("name_taken");
    expect(settingsFailure(422, body("name is reserved [name: api]"))).toBe("name_invalid");
    expect(settingsFailure(422, body("name pattern is not allowed [pattern: *.keys]"))).toBe("name_invalid");
  });
});

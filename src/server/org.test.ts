import { describe, expect, it } from "vitest";
import { newTeamInput } from "../lib/org.ts";
import { toEditOrgOption, toOrgMember, toOrgOptions, toTeam, toTeamOption } from "./org.ts";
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

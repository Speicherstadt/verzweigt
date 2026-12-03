import type {
  MembersPage,
  OrgOptions,
  OrgProfile,
  OrgRole,
  Team,
  TeamInput,
  TeamPage,
  TeamSummary,
} from "../lib/org.ts";
import type { SettingsResult } from "../lib/settings-types.ts";
import type { Viewer } from "../lib/types.ts";
import { imageResult } from "./account-calls.ts";
import { call, callNoContent, forgejo } from "./forgejo/client.ts";
import type { Result } from "./forgejo/errors.ts";
import {
  OWNERS_TEAM,
  orgDeleteFailure,
  toEditOrgOption,
  toOrgMember,
  toOrgOptions,
  toTeam,
  toTeamMember,
  toTeamOption,
  toTeamRepo,
} from "./org.ts";
import { ownsOrg, settingsCall } from "./settings-calls.ts";

/**
 * Aufrufe an Forgejo für Profil, Mitglieder und Teams einer Organisation (routers/api/v1/org/org.go, member.go,
 * team.go, avatar.go); die Server-Funktionen in src/server/fns/org*.ts nutzen sie. Forgejo prüft die Rechte.
 */

/** Höchstens so viele je Liste; Forgejo begrenzt eine Seite auf MAX_RESPONSE_ITEMS (50) */
const LIMIT = 50;

const NO_CONTENT = { parseAs: "text" } as const;

const lower = (value: string | undefined) => (value ?? "").toLowerCase();

/**
 * Owner wie reqOrgOwnership (ownsOrg), Mitglied über GET /orgs/{org}/members/{username}: Forgejo antwortet 204 nur
 * Mitgliedern, die nach sich selbst fragen (IsMember in routers/api/v1/org/member.go), sonst 404
 */
export async function orgRole(org: string, viewer: Viewer): Promise<OrgRole> {
  if (await ownsOrg(org, viewer)) return "owner";
  const member = await callNoContent(() =>
    forgejo().GET("/orgs/{org}/members/{username}", {
      params: { path: { org, username: viewer.login } },
      ...NO_CONTENT,
    }),
  );
  return member.ok ? "member" : null;
}

export async function loadOrgProfile(org: string): Promise<Result<OrgProfile>> {
  const found = await call(() => forgejo().GET("/orgs/{org}", { params: { path: { org } } }));
  if (!found.ok) return found;
  return {
    ok: true,
    data: { login: found.data.name ?? org, avatar: found.data.avatar_url ?? "", options: toOrgOptions(found.data) },
  };
}

export const updateOrg = (org: string, changed: Partial<OrgOptions>): Promise<SettingsResult> =>
  settingsCall(() => forgejo().PATCH("/orgs/{org}", { params: { path: { org } }, body: toEditOrgOption(changed) }));

/** Wie beim eigenen Avatar: ein Bild, das Forgejo nicht lesen kann, kommt als 500 (UpdateAvatar in avatar.go) */
export const uploadOrgAvatar = async (org: string, image: string): Promise<SettingsResult> =>
  imageResult(
    await settingsCall(() =>
      forgejo().POST("/orgs/{org}/avatar", { params: { path: { org } }, body: { image }, ...NO_CONTENT }),
    ),
  );

export const deleteOrgAvatar = (org: string): Promise<SettingsResult> =>
  settingsCall(() => forgejo().DELETE("/orgs/{org}/avatar", { params: { path: { org } }, ...NO_CONTENT }));

/** Forgejo legt eine Weiterleitung vom alten Namen an (renameUser in services/user/user.go) */
export const renameOrg = (org: string, newName: string): Promise<SettingsResult> =>
  settingsCall(() =>
    forgejo().POST("/orgs/{org}/rename", { params: { path: { org } }, body: { new_name: newName }, ...NO_CONTENT }),
  );

/** Lehnt Forgejo ohne Grund ab, zählt Verzweigt Repos und Pakete nach (orgDeleteFailure) */
export async function deleteOrg(org: string): Promise<SettingsResult> {
  const result = await settingsCall(() =>
    forgejo().DELETE("/orgs/{org}", { params: { path: { org } }, ...NO_CONTENT }),
  );
  if (result.ok || result.reason !== "unknown") return result;
  const query = { limit: 1 };
  const [repos, packages] = await Promise.all([
    call(() => forgejo().GET("/orgs/{org}/repos", { params: { path: { org }, query } })),
    call(() => forgejo().GET("/packages/{owner}", { params: { path: { owner: org }, query } })),
  ]);
  return {
    ok: false,
    reason: orgDeleteFailure(repos.ok ? repos.data.length : -1, packages.ok ? packages.data.length : -1),
  };
}

/**
 * Ein Team über seinen Namen, ohne Groß und klein, aus der Liste aller Teams; die Suche (/teams/search) findet für
 * alle außer Administratoren der Instanz nur die eigenen Teams (SearchTeam in routers/api/v1/org/team.go)
 */
async function findTeam(org: string, name: string): Promise<Result<Team>> {
  for (let page = 1; ; page++) {
    const teams = await call(() =>
      forgejo().GET("/orgs/{org}/teams", { params: { path: { org }, query: { page, limit: LIMIT } } }),
    );
    if (!teams.ok) return teams;
    const team = teams.data.find((entry) => lower(entry.name) === lower(name));
    if (team) return { ok: true, data: toTeam(team) };
    if (teams.data.length < LIMIT) return { ok: false, error: "not_found" };
  }
}

/** Logins der Owner, oder null, wenn die Person die Mitglieder des Teams „Owners“ nicht sehen darf */
async function ownerLogins(org: string): Promise<Set<string> | null> {
  const owners = await findTeam(org, OWNERS_TEAM);
  if (!owners.ok) return null;
  const members = await call(() =>
    forgejo().GET("/teams/{id}/members", { params: { path: { id: owners.data.id }, query: { limit: LIMIT } } }),
  );
  return members.ok ? new Set(members.data.map((user) => lower(user.login))) : null;
}

/**
 * Öffentliche Mitglieder klein geschrieben. Die Liste /public_members zeigt Administratoren der Instanz alle
 * (PublicOnly in models/organization/org.go); für sie fragt Verzweigt je Person (IsPublicMember in member.go).
 */
async function publicLogins(org: string, logins: string[], viewer: Viewer): Promise<Set<string>> {
  if (viewer.isAdmin) {
    const checks = await Promise.all(
      logins.map((username) =>
        callNoContent(() =>
          forgejo().GET("/orgs/{org}/public_members/{username}", {
            params: { path: { org, username } },
            ...NO_CONTENT,
          }),
        ),
      ),
    );
    return new Set(logins.filter((_, index) => checks[index]?.ok).map(lower));
  }
  const visible = await call(() =>
    forgejo().GET("/orgs/{org}/public_members", { params: { path: { org }, query: { limit: LIMIT } } }),
  );
  return new Set(visible.ok ? visible.data.map((user) => lower(user.login)) : []);
}

/** Mitglieder sehen alle, andere nur die öffentlichen (ListMembers in member.go) */
export async function loadMembers(org: string, viewer: Viewer): Promise<Result<MembersPage>> {
  const [members, owners] = await Promise.all([
    call(() => forgejo().GET("/orgs/{org}/members", { params: { path: { org }, query: { limit: LIMIT } } })),
    ownerLogins(org),
  ]);
  if (!members.ok) return members;
  const visible = await publicLogins(
    org,
    members.data.map((user) => user.login ?? ""),
    viewer,
  );
  return {
    ok: true,
    data: {
      members: members.data.map((user) => toOrgMember(user, visible, owners)),
      total: members.total ?? members.data.length,
    },
  };
}

/** Den letzten Owner lässt Forgejo nicht gehen (ErrLastOrgOwner, settingsFailure) */
export const removeMember = (org: string, login: string): Promise<SettingsResult> =>
  settingsCall(() =>
    forgejo().DELETE("/orgs/{org}/members/{username}", { params: { path: { org, username: login } }, ...NO_CONTENT }),
  );

/** Nur die eigene Mitgliedschaft, auch für Owner (PublicizeMember und ConcealMember in member.go) */
export function setMemberPublic(org: string, login: string, visible: boolean): Promise<SettingsResult> {
  const params = { path: { org, username: login } };
  return settingsCall(() =>
    visible
      ? forgejo().PUT("/orgs/{org}/public_members/{username}", { params, ...NO_CONTENT })
      : forgejo().DELETE("/orgs/{org}/public_members/{username}", { params, ...NO_CONTENT }),
  );
}

/** Alle Teams; wer kein Owner ist, öffnet nur die eigenen (GET /user/teams, über alle Organisationen) */
export async function loadTeams(org: string, role: OrgRole): Promise<Result<TeamSummary[]>> {
  const query = { limit: LIMIT };
  const [teams, mine] = await Promise.all([
    call(() => forgejo().GET("/orgs/{org}/teams", { params: { path: { org }, query } })),
    role === "owner" ? null : call(() => forgejo().GET("/user/teams", { params: { query } })),
  ]);
  if (!teams.ok) return teams;
  const own = new Set(mine?.ok ? mine.data.map((team) => team.id) : []);
  return {
    ok: true,
    data: teams.data.map((team) => ({ ...toTeam(team), canOpen: role === "owner" || own.has(team.id) })),
  };
}

/**
 * Ein Team über seinen Namen, wie im Forgejo-UI (/org/{org}/teams/{team}). Mitglieder der Organisation, die nicht im
 * Team sind, bekommen 403 (reqTeamMembership); Verzweigt antwortet dann wie Forgejo im UI mit 404.
 */
export async function loadTeamPage(org: string, name: string, role: OrgRole): Promise<Result<TeamPage>> {
  const team = await findTeam(org, name);
  if (!team.ok) return team;
  const path = { id: team.data.id };
  const query = { limit: LIMIT };
  const [members, repos, orgRepos] = await Promise.all([
    call(() => forgejo().GET("/teams/{id}/members", { params: { path, query } })),
    call(() => forgejo().GET("/teams/{id}/repos", { params: { path, query } })),
    role === "owner" && !team.data.allRepos
      ? call(() => forgejo().GET("/orgs/{org}/repos", { params: { path: { org }, query } }))
      : null,
  ]);
  if (!members.ok) return members.error === "forbidden" ? { ok: false, error: "not_found" } : members;
  if (!repos.ok) return repos.error === "forbidden" ? { ok: false, error: "not_found" } : repos;
  const present = new Set(repos.data.map((repo) => lower(repo.name)));
  return {
    ok: true,
    data: {
      team: team.data,
      members: members.data.map(toTeamMember),
      repos: repos.data.map(toTeamRepo),
      addableRepos: orgRepos?.ok
        ? orgRepos.data.map((repo) => repo.name ?? "").filter((repo) => repo && !present.has(lower(repo)))
        : [],
    },
  };
}

export const createTeam = (org: string, input: TeamInput): Promise<SettingsResult> =>
  settingsCall(() => forgejo().POST("/orgs/{org}/teams", { params: { path: { org } }, body: toTeamOption(input) }));

/**
 * Das Team „Owners“ bearbeitet und löscht Verzweigt nicht: Die API ließe es löschen (DeleteTeam in team.go prüft das
 * nicht), und beim Bearbeiten setzt sie seine Bereiche auf Admin (attachAdminTeamUnits). Das Forgejo-UI sperrt beides.
 */
async function unlessOwners(id: number, request: () => Promise<SettingsResult>): Promise<SettingsResult> {
  const team = await call(() => forgejo().GET("/teams/{id}", { params: { path: { id } } }));
  if (!team.ok) return { ok: false, reason: team.error === "not_found" ? "not_found" : "forbidden" };
  return toTeam(team.data).owners ? { ok: false, reason: "invalid" } : request();
}

export const editTeam = (id: number, input: TeamInput): Promise<SettingsResult> =>
  unlessOwners(id, () =>
    settingsCall(() => forgejo().PATCH("/teams/{id}", { params: { path: { id } }, body: toTeamOption(input) })),
  );

export const deleteTeam = (id: number): Promise<SettingsResult> =>
  unlessOwners(id, () =>
    settingsCall(() => forgejo().DELETE("/teams/{id}", { params: { path: { id } }, ...NO_CONTENT })),
  );

/**
 * Hinzufügen nimmt die Person in die Organisation auf; mit ADD_MEMBERS_BY_INVITATIONS lädt Forgejo stattdessen ein
 * (InviteOrAddTeamMember in services/org/team_invite.go). Eine unbekannte Person ist 404.
 */
export async function setTeamMember(id: number, login: string, add: boolean): Promise<SettingsResult> {
  const params = { path: { id, username: login } };
  const result = await settingsCall(() =>
    add
      ? forgejo().PUT("/teams/{id}/members/{username}", { params, ...NO_CONTENT })
      : forgejo().DELETE("/teams/{id}/members/{username}", { params, ...NO_CONTENT }),
  );
  return !result.ok && result.reason === "not_found" ? { ok: false, reason: "user_not_found" } : result;
}

export function setTeamRepo(id: number, org: string, repo: string, add: boolean): Promise<SettingsResult> {
  const params = { path: { id, org, repo } };
  return settingsCall(() =>
    add
      ? forgejo().PUT("/teams/{id}/repos/{org}/{repo}", { params, ...NO_CONTENT })
      : forgejo().DELETE("/teams/{id}/repos/{org}/{repo}", { params, ...NO_CONTENT }),
  );
}

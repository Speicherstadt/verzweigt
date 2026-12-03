import {
  isExternalUnit,
  ORG_VISIBILITIES,
  type OrgMember,
  type OrgOptions,
  type OrgVisibility,
  TEAM_UNITS,
  type Team,
  type TeamInput,
  type TeamMember,
  type TeamRepo,
  type TeamUnit,
  type UnitAccess,
} from "../lib/org.ts";
import type { SettingsFailure } from "../lib/settings-types.ts";
import type { components } from "./forgejo/schema.gen.ts";

/** Übersetzt Antworten von Forgejo zu Organisationen und Teams für die Oberfläche (src/lib/org.ts) und zurück */

type S = components["schemas"];

const visibility = (value: string | undefined): OrgVisibility =>
  (ORG_VISIBILITIES as readonly string[]).includes(value ?? "") ? (value as OrgVisibility) : "public";

export const toOrgOptions = (org: S["Organization"]): OrgOptions => ({
  fullName: org.full_name ?? "",
  email: org.email ?? "",
  description: org.description ?? "",
  website: org.website ?? "",
  location: org.location ?? "",
  visibility: visibility(org.visibility),
  repoAdminChangeTeamAccess: org.repo_admin_change_team_access ?? false,
});

/** Nur die übergebenen Felder; fehlende lässt Forgejo unverändert (optional.FromPtr in Edit, routers/api/v1/org/org.go) */
export const toEditOrgOption = (changed: Partial<OrgOptions>): S["EditOrgOption"] => ({
  full_name: changed.fullName,
  email: changed.email,
  description: changed.description,
  website: changed.website,
  location: changed.location,
  visibility: changed.visibility,
  repo_admin_change_team_access: changed.repoAdminChangeTeamAccess,
});

export const toTeamMember = (user: S["User"]): TeamMember => ({
  login: user.login ?? "",
  fullName: user.full_name ?? "",
  avatar: user.avatar_url ?? "",
});

/** `publicLogins` und `ownerLogins` klein geschrieben; ownerLogins null, wenn die Person die Owner nicht sehen darf */
export const toOrgMember = (
  user: S["User"],
  publicLogins: ReadonlySet<string>,
  ownerLogins: ReadonlySet<string> | null,
): OrgMember => {
  const login = (user.login ?? "").toLowerCase();
  return { ...toTeamMember(user), public: publicLogins.has(login), owner: ownerLogins ? ownerLogins.has(login) : null };
};

export const toTeamRepo = (repo: S["Repository"]): TeamRepo => ({
  name: repo.name ?? "",
  description: repo.description ?? "",
  private: repo.private ?? false,
});

/** Forgejo meldet Admin und Owner je Bereich als „admin“ und „owner“; ein fehlender Bereich ist „none“ */
function unitAccess(value: string | undefined): UnitAccess {
  if (value === "read" || value === "write") return value;
  return value === "admin" || value === "owner" ? "write" : "none";
}

/** Owners heißt das Team immer (OwnerTeamName in models/organization/team.go) */
export const OWNERS_TEAM = "Owners";

export function toTeam(team: S["Team"]): Team {
  const permission = team.permission ?? "none";
  return {
    id: team.id ?? 0,
    name: team.name ?? "",
    description: team.description ?? "",
    permission,
    admin: permission === "admin" || permission === "owner",
    units: Object.fromEntries(TEAM_UNITS.map((unit) => [unit, unitAccess(team.units_map?.[unit])])) as Record<
      TeamUnit,
      UnitAccess
    >,
    allRepos: team.includes_all_repositories ?? false,
    canCreateRepos: team.can_create_org_repo ?? false,
    owners: team.name === OWNERS_TEAM,
  };
}

/**
 * Text für POST /orgs/{org}/teams und PATCH /teams/{id}. Unter Admin berechnet Forgejo das Recht aus den Bereichen
 * (MinUnitAccessMode in CreateTeam und EditTeam, routers/api/v1/org/team.go); `permission` muss beim Bearbeiten
 * trotzdem dabei sein, sonst übernimmt Forgejo weder Recht noch „alle Repos“. Bei Admin setzt Forgejo alle Bereiche
 * selbst. Externe Tracker und Wikis kennen nur Lesen.
 */
export function toTeamOption(input: TeamInput): S["CreateTeamOption"] & S["EditTeamOption"] {
  const base = {
    name: input.name,
    description: input.description,
    includes_all_repositories: input.allRepos,
    can_create_org_repo: input.canCreateRepos,
  };
  if (input.admin) return { ...base, permission: "admin" };
  const units = Object.fromEntries(
    TEAM_UNITS.map((unit) => {
      const access = input.units[unit];
      return [unit, isExternalUnit(unit) && access === "write" ? "read" : access];
    }),
  );
  return { ...base, permission: "read", units_map: units };
}

/**
 * Warum Forgejo eine Organisation nicht löscht: Sie hat noch Repos (ErrUserOwnRepos) oder Pakete (ErrUserOwnPackages
 * in DeleteOrganization, services/org/org.go). Die API meldet beides mit 500 und ohne Text (APIContext.Error in
 * services/context/api.go); Verzweigt zählt danach nach, -1 heißt: nicht lesbar.
 */
export function orgDeleteFailure(repos: number, packages: number): SettingsFailure {
  if (repos > 0) return "org_has_repos";
  if (packages > 0) return "org_has_packages";
  return "unknown";
}

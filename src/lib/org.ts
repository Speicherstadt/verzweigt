/**
 * Organisation, gemeinsam für Server und Browser: Profil, Mitglieder und Teams unter /orgs/{org} und /teams/{id} der
 * API (routers/api/v1/api.go). Forgejo prüft die Rechte; Verzweigt zeigt Knöpfe nur, wo sie gehen.
 */

/** Anfang der Schlüssel in TanStack Query, neben „actions“ und „access“ (src/lib/actions-settings.ts, queries) */
export const orgKey = (org: string, part: "profile" | "members" | "teams") => ["org-settings", org, part] as const;

/**
 * Die Rolle der angemeldeten Person: Owner verwalten alles (reqOrgOwnership), Mitglieder sehen Mitglieder und Teams
 * (reqOrgMembership in routers/api/v1/api.go), alle anderen nichts davon
 */
export type OrgRole = "owner" | "member" | null;

export const ORG_VISIBILITIES = ["public", "limited", "private"] as const;
export type OrgVisibility = (typeof ORG_VISIBILITIES)[number];

/** Felder von EditOrgOption (modules/structs/org.go), die Forgejo in der Organisation auch zurückgibt */
export type OrgOptions = {
  fullName: string;
  email: string;
  description: string;
  website: string;
  location: string;
  visibility: OrgVisibility;
  /** Repo-Admins dürfen Teams am Repo hinzufügen und entfernen */
  repoAdminChangeTeamAccess: boolean;
};

export type OrgProfile = { login: string; avatar: string; options: OrgOptions };

/**
 * Ein Name, den Forgejo einer Organisation gibt (IsValidUsername in modules/validation/helpers.go, MaxSize(40) in
 * CreateOrgOption): Buchstabe oder Ziffer am Anfang, danach auch „-“, „_“ und „.“, aber nicht doppelt und nicht am
 * Ende. Punkte erlaubt Forgejo nur mit ALLOW_DOTS_IN_USERNAMES (Standard); sonst lehnt es den Namen selbst ab.
 */
export function isOrgName(name: string): boolean {
  return name.length <= 40 && /^[\da-zA-Z][-.\w]*$/.test(name) && !/[-._]{2,}|[-._]$/.test(name);
}

/** Längen wie EditOrgOption (binding:"MaxSize(…)") */
export const ORG_LIMITS = { fullName: 100, email: 255, description: 255, website: 255, location: 50 } as const;

export type OrgMember = {
  login: string;
  fullName: string;
  avatar: string;
  /** Die Mitgliedschaft steht öffentlich auf dem Profil (GET /orgs/{org}/public_members) */
  public: boolean;
  /** Im Team „Owners“; null, wenn die Person dessen Mitglieder nicht sehen darf */
  owner: boolean | null;
};

export type MembersPage = { members: OrgMember[]; total: number };

/**
 * Bereiche eines Repos, auf die ein Team Rechte hat (units_map in CreateTeamOption, modules/structs/org_team.go);
 * die externen Tracker und Wikis kennen nur Lesen (attachAdminTeamUnits in routers/api/v1/org/team.go)
 */
export const TEAM_UNITS = [
  "repo.code",
  "repo.issues",
  "repo.pulls",
  "repo.releases",
  "repo.wiki",
  "repo.projects",
  "repo.packages",
  "repo.actions",
  "repo.ext_issues",
  "repo.ext_wiki",
] as const;
export type TeamUnit = (typeof TEAM_UNITS)[number];

export const UNIT_ACCESS = ["none", "read", "write"] as const;
export type UnitAccess = (typeof UNIT_ACCESS)[number];

export const isExternalUnit = (unit: TeamUnit) => unit === "repo.ext_issues" || unit === "repo.ext_wiki";

/** Was sich an einem Team einstellen lässt, wie im Formular von Forgejo (templates/org/team/new.tmpl) */
export type TeamInput = {
  name: string;
  description: string;
  /** Admin auf allen Bereichen; sonst gelten die Rechte je Bereich */
  admin: boolean;
  units: Record<TeamUnit, UnitAccess>;
  allRepos: boolean;
  canCreateRepos: boolean;
};

export type Team = TeamInput & {
  id: number;
  /** none, read, write, admin oder owner; bei Bereichen das kleinste Recht über „none“ (MinUnitAccessMode) */
  permission: string;
  /** Das Team „Owners“: Verzweigt bearbeitet und löscht es nicht (editTeam in src/server/org-calls.ts) */
  owners: boolean;
};

export type TeamSummary = Team & {
  /** Owner und Mitglieder des Teams sehen es an (reqTeamMembership in routers/api/v1/api.go) */
  canOpen: boolean;
};

export type TeamMember = { login: string; fullName: string; avatar: string };
export type TeamRepo = { name: string; description: string; private: boolean };

export type TeamPage = {
  team: Team;
  members: TeamMember[];
  repos: TeamRepo[];
  /** Repos der Organisation, die dem Team noch fehlen; leer für alle, die sie nicht hinzufügen dürfen */
  addableRepos: string[];
};

/** Länge wie CreateTeamOption (MaxSize(255)); die Zeichen wie AlphaDashDot */
export const TEAM_LIMITS = { name: 255, description: 255 } as const;

/** Ein neues Team: Lesen auf Code, Issues und Pull Requests, sonst nichts */
export function newTeamInput(): TeamInput {
  const units = Object.fromEntries(TEAM_UNITS.map((unit) => [unit, "none"])) as Record<TeamUnit, UnitAccess>;
  return {
    name: "",
    description: "",
    admin: false,
    units: { ...units, "repo.code": "read", "repo.issues": "read", "repo.pulls": "read" },
    allRepos: false,
    canCreateRepos: false,
  };
}

/** Der Teil eines Teams, den das Formular bearbeitet */
export const teamInputOf = ({ name, description, admin, units, allRepos, canCreateRepos }: Team): TeamInput => ({
  name,
  description,
  admin,
  units,
  allRepos,
  canCreateRepos,
});

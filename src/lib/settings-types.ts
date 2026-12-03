import type { MergeStyle } from "./types.ts";

/**
 * Daten der Einstellungen eines Repos, gemeinsam für Server und Browser. Die Felder folgen EditRepoOption der API
 * (PATCH /repos/{owner}/{repo}), in camelCase; nur, was Forgejo im Repository auch zurückgibt, damit das Formular den
 * gespeicherten Stand zeigt (allow_manual_merge und autodetect_manual_merge fehlen dort und deshalb hier).
 */

/** Bereiche, die PATCH /repos/{owner}/{repo} an- und ausschaltet (updateRepoUnits in routers/api/v1/repo/repo.go) */
export const REPO_UNITS = ["issues", "pulls", "wiki", "releases", "projects", "packages", "actions"] as const;
export type RepoUnit = (typeof REPO_UNITS)[number];

/** Wie ein veralteter Branch eines Pull Requests aktualisiert wird (default_update_style) */
export const UPDATE_STYLES = ["merge", "rebase"] as const;
export type UpdateStyle = (typeof UPDATE_STYLES)[number];

export type RepoOptions = {
  description: string;
  website: string;
  private: boolean;
  template: boolean;
  defaultBranch: string;
  hasIssues: boolean;
  hasPulls: boolean;
  hasWiki: boolean;
  hasReleases: boolean;
  hasProjects: boolean;
  hasPackages: boolean;
  hasActions: boolean;
  allowMerge: boolean;
  allowRebase: boolean;
  allowRebaseMerge: boolean;
  allowSquash: boolean;
  allowFastForwardOnly: boolean;
  allowRebaseUpdate: boolean;
  defaultMergeStyle: MergeStyle;
  defaultUpdateStyle: UpdateStyle;
  defaultDeleteBranchAfterMerge: boolean;
  defaultAllowMaintainerEdit: boolean;
  ignoreWhitespaceConflicts: boolean;
};

/** Eine ausstehende Übertragung (repo_transfer im Repository, services/convert/repository.go) */
export type PendingTransfer = { doer: string; recipient: string };

export type RepoSettings = {
  owner: string;
  name: string;
  ownerIsOrg: boolean;
  archived: boolean;
  mirror: boolean;
  empty: boolean;
  /** Issues oder Wiki liegen außerhalb; Verzweigt ändert dann nur, was es zeigt (siehe changedOptions) */
  externalTracker: boolean;
  externalWiki: boolean;
  options: RepoOptions;
  transfer: PendingTransfer | null;
  /**
   * Ob die Person das Repo besitzt: sie selbst, bei einer Organisation ihre Owner, und Administratoren der Instanz.
   * Nur sie dürfen übertragen und über die API Secrets, Variablen und Runner verwalten (reqOwner in
   * routers/api/v1/api.go); Admins des Repos können das nur im Forgejo-UI.
   */
  isOwner: boolean;
  /** Bei einem Pull-Mirror die Quelle, der Abstand als Go-Dauer und der letzte Abgleich; sonst null */
  pullMirror: { source: string; interval: string; updatedAt: string } | null;
};

export const COLLABORATOR_PERMISSIONS = ["read", "write", "admin"] as const;
export type CollaboratorPermission = (typeof COLLABORATOR_PERMISSIONS)[number];

export type Collaborator = { login: string; fullName: string; avatar: string; permission: CollaboratorPermission };

export type RepoTeam = {
  name: string;
  description: string;
  permission: string;
  /** Das Team hat Zugriff auf alle Repos der Organisation; Entfernen geht dann nicht */
  allRepos: boolean;
};

export type CollaborationPage = {
  collaborators: Collaborator[];
  /** null, wenn das Repo keiner Organisation gehört */
  teams: {
    list: RepoTeam[];
    /** Teams der Organisation, die noch fehlen; leer, wenn die Person sie nicht sehen darf */
    available: string[];
    /** Repo-Admins dürfen Teams nur ändern, wenn die Organisation es erlaubt (changeRepoTeam in routers/api/v1/repo/teams.go) */
    canChange: boolean;
  } | null;
};

export type DeployKey = {
  id: number;
  title: string;
  fingerprint: string;
  readOnly: boolean;
  createdAt: string;
};

/** Wer pushen darf: niemand, alle mit Schreibrecht oder nur die genannten Personen */
export const PUSH_MODES = ["none", "all", "list"] as const;
export type PushMode = (typeof PUSH_MODES)[number];

/** Eine Regel für geschützte Branches, nach CreateBranchProtectionOption, vereinfacht auf Benutzernamen */
export type BranchRuleInput = {
  pushMode: PushMode;
  pushUsers: string[];
  pushDeployKeys: boolean;
  requiredApprovals: number;
  dismissStaleApprovals: boolean;
  ignoreStaleApprovals: boolean;
  blockOnRejectedReviews: boolean;
  blockOnOfficialReviewRequests: boolean;
  blockOnOutdatedBranch: boolean;
  enableStatusCheck: boolean;
  statusCheckContexts: string[];
  requireSignedCommits: boolean;
  protectedFilePatterns: string;
  unprotectedFilePatterns: string;
  applyToAdmins: boolean;
};

export type BranchRule = BranchRuleInput & {
  name: string;
  /** Teams in den Listen; Verzweigt bearbeitet sie nicht, behält sie aber beim Speichern */
  pushTeams: string[];
  updatedAt: string;
};

export type TagRule = { id: number; pattern: string; users: string[]; teams: string[] };

export type UserSuggestion = { login: string; fullName: string; avatar: string };

/**
 * Gründe, aus denen Forgejo eine Änderung ablehnt, als eigene Texte statt der rohen Meldung (422 und Co.);
 * die Zuordnung steht in settingsFailure (src/server/settings.ts).
 */
export const SETTINGS_FAILURES = [
  "forbidden",
  "not_found",
  "name_taken",
  "name_invalid",
  "private_forced",
  "mirror",
  "archived",
  "user_not_found",
  "team_not_found",
  "key_invalid",
  "key_exists",
  "key_title_taken",
  "rule_exists",
  "transfer_pending",
  "blocked",
  "url_invalid",
  "address_blocked",
  "interval_invalid",
  "email_taken",
  "email_invalid",
  "gpg_key_invalid",
  "gpg_email_missing",
  "signature_invalid",
  "image_invalid",
  "last_owner",
  "org_has_repos",
  "org_has_packages",
  "invalid",
  "unknown",
] as const;
export type SettingsFailure = (typeof SETTINGS_FAILURES)[number];

export type SettingsResult<T = undefined> = { ok: true; data: T } | { ok: false; reason: SettingsFailure };

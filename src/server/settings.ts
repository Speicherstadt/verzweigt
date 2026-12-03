import type {
  BranchRule,
  BranchRuleInput,
  Collaborator,
  CollaboratorPermission,
  DeployKey,
  RepoOptions,
  RepoSettings,
  RepoTeam,
  SettingsFailure,
  TagRule,
} from "../lib/settings-types.ts";
import { MERGE_STYLES, type MergeStyle } from "../lib/types.ts";
import type { components } from "./forgejo/schema.gen.ts";
import { realTime } from "./webhooks.ts";

/** Übersetzt die Einstellungen eines Repos zwischen Forgejo und der Oberfläche */

type S = components["schemas"];

const mergeStyle = (value: string | undefined): MergeStyle => MERGE_STYLES.find((style) => style === value) ?? "merge";

export function toRepoOptions(repo: S["Repository"]): RepoOptions {
  return {
    description: repo.description ?? "",
    website: repo.website ?? "",
    private: repo.private ?? false,
    template: repo.template ?? false,
    defaultBranch: repo.default_branch ?? "",
    hasIssues: repo.has_issues ?? false,
    hasPulls: repo.has_pull_requests ?? false,
    hasWiki: repo.has_wiki ?? false,
    hasReleases: repo.has_releases ?? false,
    hasProjects: repo.has_projects ?? false,
    hasPackages: repo.has_packages ?? false,
    hasActions: repo.has_actions ?? false,
    allowMerge: repo.allow_merge_commits ?? false,
    allowRebase: repo.allow_rebase ?? false,
    allowRebaseMerge: repo.allow_rebase_explicit ?? false,
    allowSquash: repo.allow_squash_merge ?? false,
    allowFastForwardOnly: repo.allow_fast_forward_only_merge ?? false,
    allowRebaseUpdate: repo.allow_rebase_update ?? false,
    defaultMergeStyle: mergeStyle(repo.default_merge_style),
    defaultUpdateStyle: repo.default_update_style === "rebase" ? "rebase" : "merge",
    defaultDeleteBranchAfterMerge: repo.default_delete_branch_after_merge ?? false,
    defaultAllowMaintainerEdit: repo.default_allow_maintainer_edit ?? false,
    ignoreWhitespaceConflicts: repo.ignore_whitespace_conflicts ?? false,
  };
}

/** `ownerIsOrg` und `isOwner` kommen aus eigenen Abrufen; die API kennzeichnet den Owner nicht als Organisation */
export function toRepoSettings(
  repo: S["Repository"],
  { ownerIsOrg, isOwner }: { ownerIsOrg: boolean; isOwner: boolean },
): RepoSettings {
  const transfer = repo.repo_transfer;
  return {
    owner: repo.owner?.login ?? "",
    name: repo.name ?? "",
    ownerIsOrg,
    archived: repo.archived ?? false,
    mirror: repo.mirror ?? false,
    empty: repo.empty ?? false,
    externalTracker: Boolean(repo.external_tracker),
    externalWiki: Boolean(repo.external_wiki),
    options: toRepoOptions(repo),
    transfer: transfer ? { doer: transfer.doer?.login ?? "", recipient: transfer.recipient?.login ?? "" } : null,
    isOwner,
    pullMirror: repo.mirror
      ? {
          source: repo.original_url ?? "",
          interval: repo.mirror_interval ?? "",
          updatedAt: realTime(repo.mirror_updated),
        }
      : null,
  };
}

/** Die Felder von RepoOptions unter ihren Namen in EditRepoOption */
const OPTION_FIELDS = {
  // i18n-ignore: Feldname der API
  description: "description",
  website: "website",
  private: "private",
  template: "template",
  defaultBranch: "default_branch",
  hasIssues: "has_issues",
  hasPulls: "has_pull_requests",
  hasWiki: "has_wiki",
  hasReleases: "has_releases",
  hasProjects: "has_projects",
  hasPackages: "has_packages",
  hasActions: "has_actions",
  allowMerge: "allow_merge_commits",
  allowRebase: "allow_rebase",
  allowRebaseMerge: "allow_rebase_explicit",
  allowSquash: "allow_squash_merge",
  allowFastForwardOnly: "allow_fast_forward_only_merge",
  allowRebaseUpdate: "allow_rebase_update",
  defaultMergeStyle: "default_merge_style",
  defaultUpdateStyle: "default_update_style",
  defaultDeleteBranchAfterMerge: "default_delete_branch_after_merge",
  defaultAllowMaintainerEdit: "default_allow_maintainer_edit",
  ignoreWhitespaceConflicts: "ignore_whitespace_conflicts",
} as const satisfies Record<keyof RepoOptions, keyof S["EditRepoOption"]>;

/** Der Text für PATCH /repos/{owner}/{repo} aus den geänderten Feldern */
export function toEditRepoOption(options: Partial<RepoOptions>): S["EditRepoOption"] {
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(options)) {
    if (value !== undefined) body[OPTION_FIELDS[key as keyof RepoOptions]] = value;
  }
  return body as S["EditRepoOption"];
}

/** „owner“ hat, wem das Repo gehört; Verzweigt zeigt das wie Forgejo als Admin (RepoCollaboratorPermission) */
export function toCollaborator(user: S["User"], permission: string | undefined): Collaborator {
  const level: CollaboratorPermission =
    permission === "admin" || permission === "owner" ? "admin" : permission === "write" ? "write" : "read";
  return { login: user.login ?? "", fullName: user.full_name ?? "", avatar: user.avatar_url ?? "", permission: level };
}

export const toRepoTeam = (team: S["Team"]): RepoTeam => ({
  name: team.name ?? "",
  description: team.description ?? "",
  permission: team.permission ?? "none",
  allRepos: team.includes_all_repositories ?? false,
});

export const toDeployKey = (key: S["DeployKey"]): DeployKey => ({
  id: key.id ?? 0,
  title: key.title ?? "",
  fingerprint: key.fingerprint ?? "",
  readOnly: key.read_only ?? false,
  createdAt: key.created_at ?? "",
});

export function toBranchRule(rule: S["BranchProtection"]): BranchRule {
  const pushMode = !rule.enable_push ? "none" : rule.enable_push_whitelist ? "list" : "all";
  return {
    name: rule.rule_name || rule.branch_name || "",
    pushMode,
    pushUsers: rule.push_whitelist_usernames ?? [],
    pushTeams: rule.push_whitelist_teams ?? [],
    pushDeployKeys: rule.push_whitelist_deploy_keys ?? false,
    requiredApprovals: rule.required_approvals ?? 0,
    dismissStaleApprovals: rule.dismiss_stale_approvals ?? false,
    ignoreStaleApprovals: rule.ignore_stale_approvals ?? false,
    blockOnRejectedReviews: rule.block_on_rejected_reviews ?? false,
    blockOnOfficialReviewRequests: rule.block_on_official_review_requests ?? false,
    blockOnOutdatedBranch: rule.block_on_outdated_branch ?? false,
    enableStatusCheck: rule.enable_status_check ?? false,
    statusCheckContexts: rule.status_check_contexts ?? [],
    requireSignedCommits: rule.require_signed_commits ?? false,
    protectedFilePatterns: rule.protected_file_patterns ?? "",
    unprotectedFilePatterns: rule.unprotected_file_patterns ?? "",
    applyToAdmins: rule.apply_to_admins ?? false,
    updatedAt: rule.updated_at ?? "",
  };
}

/**
 * Text für POST und PATCH /branch_protections. Die Listen gelten nur mit ihrem Schalter (CreateBranchProtection in
 * routers/api/v1/repo/branch.go: EnableWhitelist = EnablePush && EnablePushWhitelist); ohne Liste schickt Verzweigt
 * sie leer, damit eine alte Liste nicht stehen bleibt.
 */
export function toBranchProtectionOption(input: BranchRuleInput): S["EditBranchProtectionOption"] {
  const list = input.pushMode === "list";
  return {
    enable_push: input.pushMode !== "none",
    enable_push_whitelist: list,
    push_whitelist_usernames: list ? input.pushUsers : [],
    push_whitelist_deploy_keys: list && input.pushDeployKeys,
    required_approvals: input.requiredApprovals,
    dismiss_stale_approvals: input.dismissStaleApprovals,
    ignore_stale_approvals: input.ignoreStaleApprovals,
    block_on_rejected_reviews: input.blockOnRejectedReviews,
    block_on_official_review_requests: input.blockOnOfficialReviewRequests,
    block_on_outdated_branch: input.blockOnOutdatedBranch,
    enable_status_check: input.enableStatusCheck,
    status_check_contexts: input.enableStatusCheck ? input.statusCheckContexts : [],
    require_signed_commits: input.requireSignedCommits,
    protected_file_patterns: input.protectedFilePatterns,
    unprotected_file_patterns: input.unprotectedFilePatterns,
    apply_to_admins: input.applyToAdmins,
  };
}

export const toTagRule = (rule: S["TagProtection"]): TagRule => ({
  id: rule.id ?? 0,
  pattern: rule.name_pattern ?? "",
  users: rule.whitelist_usernames ?? [],
  teams: rule.whitelist_teams ?? [],
});

/** Die Meldung aus dem JSON von Forgejo ({"message": …}, APIContext.Error in services/context/api.go) */
function messageOf(body: string): string {
  try {
    const parsed: unknown = JSON.parse(body);
    if (parsed && typeof parsed === "object" && "message" in parsed && typeof parsed.message === "string") {
      return parsed.message.toLowerCase();
    }
  } catch {
    // kein JSON
  }
  return "";
}

/**
 * Ordnet eine Ablehnung von Forgejo einem Grund zu, nach den Meldungen in routers/api/v1/repo/ (repo.go: Umbenennen,
 * privat, Archiv, Abstand des Mirrors; transfer.go; collaborators.go; key.go; branch.go und tag.go: Regeln; action.go;
 * mirror.go), routers/api/v1/user/ (email.go, gpg_key.go), routers/api/v1/utils/hook.go (Adresse) und
 * must_not_be_archived.go (423). Die rohe Meldung erscheint nie in der Oberfläche.
 */
export function settingsFailure(status: number, body: string): SettingsFailure {
  const text = messageOf(body);
  // Mit 500, aber mit Meldung: der letzte Owner (ErrLastOrgOwner in models/organization/org.go) und ein vergebener
  // Name beim Umbenennen eines Teams (UpdateTeam in models/org_team.go; EditTeam in routers/api/v1/org/team.go)
  if (text.includes("last member of owner team")) return "last_owner";
  if (status === 500 && text.includes("team already exists")) return "name_taken";
  if (status === 423) return "archived";
  // Eine Variable gibt es schon (CreateVariable in routers/api/v1/repo/action.go), sonst eine laufende Übertragung
  if (status === 409) return text.includes("variable name") ? "name_taken" : "transfer_pending";
  if (text.includes("blocked")) return "blocked";
  // Adresse eines Mirrors in einem gesperrten Netz (HandleRemoteAddressError in routers/api/v1/repo/mirror.go)
  if (status === 401 && text.includes("permission denied")) return "address_blocked";
  if (status === 401 || status === 403) return text.includes("already exist") ? "rule_exists" : "forbidden";
  if (status === 404) {
    if (text.includes("new owner")) return "user_not_found";
    // GPG-Schlüssel ohne bestätigte Adresse des Kontos (HandleAddGPGKeyError in routers/api/v1/user/gpg_key.go)
    if (text.includes("none of the emails")) return "gpg_email_missing";
    if (text.includes("team does not exist")) return "team_not_found";
    return "not_found";
  }
  if (status === 422) return unprocessable(text);
  if (status === 400) return badRequest(text);
  return "unknown";
}

/**
 * 400 kommt von Actions (ValidateName in models/secret/secret.go: „invalid secret name“ auch für Variablen) und von
 * Push-Mirrors (CreatePushMirror: Adresse und Dauer); ein zu kurzer Abstand kommt ohne Meldung
 */
function badRequest(text: string): SettingsFailure {
  if (text.includes("name") || text.includes("cannot be ci")) return "name_invalid";
  if (text.includes("url") || text.includes("protocol") || text.includes("credentials")) return "url_invalid";
  if (text.includes("duration")) return "interval_invalid";
  return "invalid";
}

const UNPROCESSABLE: [string, SettingsFailure][] = [
  // Eigenes Konto: routers/api/v1/user/email.go und gpg_key.go
  ["email address has been used", "email_taken"],
  ["email address", "email_invalid"],
  ["public key already exists", "key_exists"],
  ["parse gpg key", "gpg_key_invalid"],
  ["signature", "signature_invalid"],
  // Blockieren einer Organisation (BlockUser in routers/api/v1/user/user.go)
  ["organization not a user", "user_not_found"],
  // vor „mirror“: „invalid mirror interval“ (updateMirror in routers/api/v1/repo/repo.go)
  ["interval", "interval_invalid"],
  ["duration", "interval_invalid"],
  ["invalid url", "url_invalid"],
  ["force private", "private_forced"],
  ["mirror", "mirror"],
  ["user does not exist", "user_not_found"],
  ["team does not exist", "team_not_found"],
  ["key content", "key_invalid"],
  ["ssh is disabled", "key_invalid"],
  ["unable to verify", "key_invalid"],
  ["already been added", "key_exists"],
  ["non-deploy key", "key_exists"],
  ["title has been used", "key_title_taken"],
  ["same name already exists", "key_title_taken"],
  ["already exists", "name_taken"],
  ["reserved", "name_invalid"],
  ["not allowed", "name_invalid"],
  ["name is invalid", "name_invalid"],
];

function unprocessable(text: string): SettingsFailure {
  return UNPROCESSABLE.find(([part]) => text.includes(part))?.[1] ?? "unknown";
}

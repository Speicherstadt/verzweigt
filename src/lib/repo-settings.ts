import type { BranchRuleInput, RepoOptions } from "./settings-types.ts";
import { MERGE_STYLES, type MergeStyle } from "./types.ts";

/** Reine Funktionen für die Formulare der Einstellungen */

/**
 * Nur die Felder, die sich gegenüber dem gespeicherten Stand geändert haben. PATCH /repos/{owner}/{repo} schickt so
 * nichts mit, was die Person nicht angefasst hat; has_issues: true ohne external_tracker schaltete etwa einen externen
 * Tracker auf den eingebauten um (updateRepoUnits in routers/api/v1/repo/repo.go).
 */
export function changedOptions<K extends keyof RepoOptions>(
  saved: RepoOptions,
  draft: Pick<RepoOptions, K>,
): Partial<Pick<RepoOptions, K>> {
  const changed: Partial<Pick<RepoOptions, K>> = {};
  for (const key of Object.keys(draft) as K[]) {
    if (draft[key] !== saved[key]) changed[key] = draft[key];
  }
  return changed;
}

/** Schalter je Merge-Variante, in der Reihenfolge von MERGE_STYLES */
export const MERGE_STYLE_OPTION = {
  merge: "allowMerge",
  rebase: "allowRebase",
  "rebase-merge": "allowRebaseMerge",
  squash: "allowSquash",
  "fast-forward-only": "allowFastForwardOnly",
} as const satisfies Record<MergeStyle, keyof RepoOptions>;

export type MergeOptions = Pick<RepoOptions, (typeof MERGE_STYLE_OPTION)[MergeStyle] | "defaultMergeStyle">;

/**
 * Forgejo nimmt jede Kombination an; ohne erlaubte Variante lässt sich aber nichts mergen, und eine Standard-Variante,
 * die nicht erlaubt ist, bietet der Merge-Knopf nicht an. Verzweigt lässt beides nicht speichern.
 */
export function mergeProblem(options: MergeOptions): "none_allowed" | "default_not_allowed" | null {
  const allowed = MERGE_STYLES.filter((style) => options[MERGE_STYLE_OPTION[style]]);
  if (allowed.length === 0) return "none_allowed";
  if (!allowed.includes(options.defaultMergeStyle)) return "default_not_allowed";
  return null;
}

/** Eine Liste aus einem Textfeld: getrennt durch Komma oder Zeilenumbruch, ohne Leeres und Doppeltes */
export function parseList(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

/** Eine neue Regel wie im Forgejo-UI: niemand darf pushen, keine Zustimmung nötig */
export const EMPTY_BRANCH_RULE: BranchRuleInput = {
  pushMode: "none",
  pushUsers: [],
  pushDeployKeys: false,
  requiredApprovals: 0,
  dismissStaleApprovals: false,
  ignoreStaleApprovals: false,
  blockOnRejectedReviews: false,
  blockOnOfficialReviewRequests: false,
  blockOnOutdatedBranch: false,
  enableStatusCheck: false,
  statusCheckContexts: [],
  requireSignedCommits: false,
  protectedFilePatterns: "",
  unprotectedFilePatterns: "",
  applyToAdmins: false,
};

/** Die bearbeitbaren Felder einer gespeicherten Regel */
export function toRuleInput(rule: BranchRuleInput): BranchRuleInput {
  return Object.fromEntries(
    (Object.keys(EMPTY_BRANCH_RULE) as (keyof BranchRuleInput)[]).map((key) => [key, rule[key]]),
  ) as BranchRuleInput;
}

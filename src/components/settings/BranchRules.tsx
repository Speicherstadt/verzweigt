import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { BranchRule } from "~/lib/settings-types.ts";
import { m } from "~/paraglide/messages.js";
import { deleteBranchRule } from "~/server/fns/access-actions.ts";
import { EmptyState } from "../EmptyState.tsx";
import { Badge } from "../ui/badge.tsx";
import { Button } from "../ui/button.tsx";
import { BranchRuleForm } from "./BranchRuleForm.tsx";
import { ConfirmButton, SettingsPanel } from "./SettingsPanel.tsx";
import { useSettingsAction } from "./use-settings-action.ts";

type RepoKey = { owner: string; repo: string };

/** Was eine Regel verlangt, in wenigen Kennzeichen */
function RuleSummary({ rule }: { rule: BranchRule }) {
  const push =
    rule.pushMode === "none"
      ? m.settings_push_none_short()
      : rule.pushMode === "all"
        ? m.settings_push_all_short()
        : m.settings_push_list_short({ count: rule.pushUsers.length + rule.pushTeams.length });
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge>{push}</Badge>
      {rule.requiredApprovals > 0 ? (
        <Badge>{m.settings_approvals_short({ count: rule.requiredApprovals })}</Badge>
      ) : null}
      {rule.enableStatusCheck ? <Badge>{m.settings_status_checks()}</Badge> : null}
      {rule.requireSignedCommits ? <Badge>{m.settings_signed_short()}</Badge> : null}
    </span>
  );
}

/**
 * Regeln für geschützte Branches: Liste, anlegen, bearbeiten (in der Zeile), löschen. Forgejo wendet die Regel mit
 * dem genauesten Muster an; die Reihenfolge der Liste ist die der API.
 */
export function BranchRules({ repoKey, rules }: { repoKey: RepoKey; rules: BranchRule[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const remove = useSettingsAction(repoKey, (name: string) => deleteBranchRule({ data: { ...repoKey, name } }));
  const adding = editing === "";
  return (
    <SettingsPanel
      title={m.settings_branches()}
      description={m.settings_branches_text()}
      actions={
        adding ? null : (
          <Button size="sm" onClick={() => setEditing("")}>
            {m.settings_rule_add()}
          </Button>
        )
      }
    >
      {adding ? (
        <div className="border-b border-border">
          <BranchRuleForm repoKey={repoKey} rule={null} onClose={() => setEditing(null)} />
        </div>
      ) : null}
      {rules.length === 0 && !adding ? (
        <EmptyState icon={<ShieldCheck />} title={m.settings_branches_empty()} />
      ) : (
        <ul aria-label={m.settings_branches()} className="divide-y divide-border">
          {rules.map((rule) =>
            editing === rule.name ? (
              <li key={rule.name}>
                <BranchRuleForm repoKey={repoKey} rule={rule} onClose={() => setEditing(null)} />
              </li>
            ) : (
              <li key={rule.name} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate font-code font-medium">{rule.name}</span>
                  <RuleSummary rule={rule} />
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={m.settings_edit_named({ name: rule.name })}
                  onClick={() => setEditing(rule.name)}
                >
                  {m.settings_edit()}
                </Button>
                <ConfirmButton
                  title={m.settings_rule_remove_title({ name: rule.name })}
                  text={m.settings_rule_remove_text()}
                  confirmLabel={m.settings_delete()}
                  aria-label={m.settings_delete_named({ name: rule.name })}
                  disabled={remove.mutation.isPending}
                  onConfirm={() => remove.mutation.mutate(rule.name)}
                >
                  {m.settings_delete()}
                </ConfirmButton>
              </li>
            ),
          )}
        </ul>
      )}
      {remove.error ? (
        <p role="alert" className="border-t border-border px-4 py-2.5 text-deleted-foreground">
          {remove.error}
        </p>
      ) : null}
    </SettingsPanel>
  );
}

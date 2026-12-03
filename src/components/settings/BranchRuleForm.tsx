import { type FormEvent, type ReactNode, useState } from "react";
import { EMPTY_BRANCH_RULE, parseList, toRuleInput } from "~/lib/repo-settings.ts";
import { type BranchRule, type BranchRuleInput, PUSH_MODES, type PushMode } from "~/lib/settings-types.ts";
import { m } from "~/paraglide/messages.js";
import { createBranchRule, editBranchRule } from "~/server/fns/access-actions.ts";
import { useDraftGuard } from "../issue/use-draft-guard.ts";
import { Button } from "../ui/button.tsx";
import { CheckboxField, TextAreaField, TextField } from "../ui/field.tsx";
import { FormFooter } from "./SettingsPanel.tsx";
import { useSettingsAction } from "./use-settings-action.ts";

type RepoKey = { owner: string; repo: string };

const PUSH_LABEL: Record<PushMode, () => string> = {
  none: m.settings_push_none,
  all: m.settings_push_all,
  list: m.settings_push_list,
};

function Group({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 border-t border-border pt-4">
      <legend className="float-left mb-3 w-full font-semibold">{legend}</legend>
      {children}
    </fieldset>
  );
}

/**
 * Anlegen oder Bearbeiten einer Regel für geschützte Branches. Listen von Personen sind Benutzernamen, getrennt durch
 * Komma; Teams in den Listen bearbeitet Forgejo, Verzweigt lässt sie beim Speichern unverändert.
 */
export function BranchRuleForm({
  repoKey,
  rule,
  onClose,
}: {
  repoKey: RepoKey;
  /** null legt eine neue Regel an */
  rule: BranchRule | null;
  onClose: () => void;
}) {
  const initial = rule ? toRuleInput(rule) : EMPTY_BRANCH_RULE;
  const [name, setName] = useState(rule?.name ?? "");
  const [draft, setDraft] = useState(initial);
  const [users, setUsers] = useState(initial.pushUsers.join(", "));
  const [contexts, setContexts] = useState(initial.statusCheckContexts.join("\n"));
  const value: BranchRuleInput = { ...draft, pushUsers: parseList(users), statusCheckContexts: parseList(contexts) };
  const dirty = JSON.stringify(value) !== JSON.stringify(initial) || (!rule && name.trim() !== "");
  const guard = useDraftGuard(dirty);
  const save = useSettingsAction(
    repoKey,
    (input: { name: string; rule: BranchRuleInput }) =>
      rule ? editBranchRule({ data: { ...repoKey, ...input } }) : createBranchRule({ data: { ...repoKey, ...input } }),
    () => {
      guard.release();
      onClose();
    },
  );
  const set = <K extends keyof BranchRuleInput>(key: K, next: BranchRuleInput[K]) =>
    setDraft((current) => ({ ...current, [key]: next }));
  const valid = name.trim() !== "" && (draft.pushMode !== "list" || value.pushUsers.length > 0 || draft.pushDeployKeys);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid && !save.mutation.isPending) save.mutation.mutate({ name: name.trim(), rule: value });
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 p-4">
      {rule ? (
        <p className="font-code font-medium">{rule.name}</p>
      ) : (
        <TextField
          label={m.settings_rule_name()}
          hint={m.settings_rule_name_hint()}
          className="max-w-sm"
          value={name}
          maxLength={255}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
      )}
      <Group legend={m.settings_push()}>
        <div className="flex flex-col gap-2">
          {PUSH_MODES.map((mode) => (
            <label key={mode} className="flex items-center gap-2.5">
              <input
                type="radio"
                name="push"
                value={mode}
                checked={draft.pushMode === mode}
                onChange={() => set("pushMode", mode)}
                className="size-4 accent-accent"
              />
              {PUSH_LABEL[mode]()}
            </label>
          ))}
        </div>
        {draft.pushMode === "list" ? (
          <>
            <TextField
              label={m.settings_push_users()}
              hint={m.settings_users_hint()}
              className="max-w-md"
              value={users}
              autoComplete="off"
              onChange={(event) => setUsers(event.target.value)}
            />
            <CheckboxField
              label={m.settings_push_deploy_keys()}
              checked={draft.pushDeployKeys}
              onChange={(event) => set("pushDeployKeys", event.target.checked)}
            />
          </>
        ) : null}
      </Group>
      <ReviewGroup draft={draft} set={set} />
      <Group legend={m.settings_status_checks()}>
        <CheckboxField
          label={m.settings_status_checks_enable()}
          checked={draft.enableStatusCheck}
          onChange={(event) => set("enableStatusCheck", event.target.checked)}
        />
        {draft.enableStatusCheck ? (
          <TextAreaField
            label={m.settings_status_checks_patterns()}
            hint={m.settings_status_checks_hint()}
            className="max-w-md [&_textarea]:font-code"
            value={contexts}
            onChange={(event) => setContexts(event.target.value)}
          />
        ) : null}
      </Group>
      <FilesGroup draft={draft} set={set} />
      <FormFooter error={save.error}>
        <Button variant="outline" size="sm" onClick={onClose}>
          {m.settings_cancel()}
        </Button>
        <Button type="submit" size="sm" disabled={!valid || !dirty || save.mutation.isPending}>
          {rule ? m.settings_save() : m.settings_rule_create()}
        </Button>
      </FormFooter>
    </form>
  );
}

type GroupProps = {
  draft: BranchRuleInput;
  set: <K extends keyof BranchRuleInput>(key: K, value: BranchRuleInput[K]) => void;
};

function ReviewGroup({ draft, set }: GroupProps) {
  return (
    <Group legend={m.settings_reviews()}>
      <TextField
        label={m.settings_required_approvals()}
        hint={m.settings_required_approvals_hint()}
        type="number"
        inputMode="numeric"
        min={0}
        max={100}
        className="max-w-xs"
        value={draft.requiredApprovals}
        onChange={(event) => set("requiredApprovals", Math.max(0, Math.min(100, Number(event.target.value) || 0)))}
      />
      <CheckboxField
        label={m.settings_dismiss_stale()}
        checked={draft.dismissStaleApprovals}
        onChange={(event) => set("dismissStaleApprovals", event.target.checked)}
      />
      <CheckboxField
        label={m.settings_ignore_stale()}
        checked={draft.ignoreStaleApprovals}
        onChange={(event) => set("ignoreStaleApprovals", event.target.checked)}
      />
      <CheckboxField
        label={m.settings_block_rejected()}
        checked={draft.blockOnRejectedReviews}
        onChange={(event) => set("blockOnRejectedReviews", event.target.checked)}
      />
      <CheckboxField
        label={m.settings_block_official()}
        checked={draft.blockOnOfficialReviewRequests}
        onChange={(event) => set("blockOnOfficialReviewRequests", event.target.checked)}
      />
      <CheckboxField
        label={m.settings_block_outdated()}
        checked={draft.blockOnOutdatedBranch}
        onChange={(event) => set("blockOnOutdatedBranch", event.target.checked)}
      />
    </Group>
  );
}

function FilesGroup({ draft, set }: GroupProps) {
  return (
    <Group legend={m.settings_commits_files()}>
      <CheckboxField
        label={m.settings_signed_commits()}
        checked={draft.requireSignedCommits}
        onChange={(event) => set("requireSignedCommits", event.target.checked)}
      />
      <TextField
        label={m.settings_protected_files()}
        hint={m.settings_file_patterns_hint()}
        className="max-w-md [&_input]:font-code"
        value={draft.protectedFilePatterns}
        maxLength={4096}
        onChange={(event) => set("protectedFilePatterns", event.target.value)}
      />
      <TextField
        label={m.settings_unprotected_files()}
        hint={m.settings_file_patterns_hint()}
        className="max-w-md [&_input]:font-code"
        value={draft.unprotectedFilePatterns}
        maxLength={4096}
        onChange={(event) => set("unprotectedFilePatterns", event.target.value)}
      />
      <CheckboxField
        label={m.settings_apply_to_admins()}
        checked={draft.applyToAdmins}
        onChange={(event) => set("applyToAdmins", event.target.checked)}
      />
    </Group>
  );
}

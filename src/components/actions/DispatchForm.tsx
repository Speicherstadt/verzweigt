import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { type FormEvent, useState } from "react";
import { type DispatchInput, type DispatchWorkflow, initialInputs } from "~/lib/action-types.ts";
import { m } from "~/paraglide/messages.js";
import type { DispatchFailure } from "~/server/action-dispatch.ts";
import { dispatchWorkflow } from "~/server/fns/action-actions.ts";
import { mutationErrorText } from "../mutation-error.ts";
import { RefMenu } from "../RefPicker.tsx";
import { Button } from "../ui/button.tsx";
import { CheckboxField, SelectField, TextField } from "../ui/field.tsx";

type RepoKey = { owner: string; repo: string };

const FAILURE_TEXT: Record<DispatchFailure, () => string> = {
  invalid: m.actions_dispatch_failed_invalid,
  not_found: m.actions_dispatch_failed_not_found,
  forbidden: m.actions_failed_forbidden,
  unknown: m.actions_failed_unknown,
};

/** Ein Feld je Eingabe nach ihrer Art; Beschriftung wie in Forgejo die Beschreibung, sonst der Schlüssel */
function InputField({
  input,
  value,
  onChange,
}: {
  input: DispatchInput;
  value: string;
  onChange: (value: string) => void;
}) {
  const label = input.description || input.key;
  const hint = input.description ? input.key : undefined;
  if (input.type === "boolean")
    return (
      <CheckboxField
        label={label}
        hint={hint}
        checked={value === "true"}
        onChange={(event) => onChange(String(event.target.checked))}
      />
    );
  if (input.type === "choice")
    return (
      <SelectField
        label={label}
        hint={hint}
        value={value}
        required={input.required}
        onChange={(event) => onChange(event.target.value)}
      >
        {input.options.includes(value) ? null : <option value={value}>{value}</option>}
        {input.options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </SelectField>
    );
  return (
    <TextField
      label={label}
      hint={hint}
      type={input.type === "number" ? "number" : "text"}
      step={input.type === "number" ? "any" : undefined}
      value={value}
      required={input.required}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/**
 * Startet einen Workflow von Hand: Branch und Eingaben, danach zum neuen Lauf. Forgejo liest die Datei auf dem
 * gewählten Branch; ihre Eingaben können von denen des Standard-Branches abweichen, die das Formular zeigt.
 */
export function DispatchForm({
  repoKey,
  workflow,
  defaultBranch,
}: {
  repoKey: RepoKey;
  workflow: DispatchWorkflow;
  defaultBranch: string;
}) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [ref, setRef] = useState(defaultBranch);
  const [refOpen, setRefOpen] = useState(false);
  const [values, setValues] = useState(() => initialInputs(workflow.inputs));
  const run = useMutation({
    mutationFn: () => dispatchWorkflow({ data: { ...repoKey, workflow: workflow.file, ref, inputs: values } }),
    onSuccess: async (result) => {
      if (!result.ok) return;
      await client.invalidateQueries({ queryKey: ["action-runs", repoKey.owner, repoKey.repo] });
      return navigate({
        to: "/$owner/$repo/actions/runs/$run",
        params: { ...repoKey, run: String(result.number) },
      });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!run.isPending) run.mutate();
  };
  const failure = run.data && !run.data.ok ? FAILURE_TEXT[run.data.reason]() : null;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{m.actions_dispatch_branch()}</span>
        <RefMenu
          owner={repoKey.owner}
          repo={repoKey.repo}
          current={{ ref, kind: "branch" }}
          label={m.actions_dispatch_branch()}
          open={refOpen}
          onOpenChange={setRefOpen}
          onPick={(next) => {
            setRef(next);
            setRefOpen(false);
          }}
          branchesOnly
        />
      </div>
      {workflow.inputs.map((input) => (
        <InputField
          key={input.key}
          input={input}
          value={values[input.key] ?? ""}
          onChange={(value) => setValues((current) => ({ ...current, [input.key]: value }))}
        />
      ))}
      {failure || run.isError ? (
        <p role="alert" className="text-deleted-foreground">
          {failure ?? mutationErrorText(run.error)}
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={run.isPending}>
          <Play aria-hidden="true" />
          {m.actions_dispatch_submit()}
        </Button>
      </div>
    </form>
  );
}

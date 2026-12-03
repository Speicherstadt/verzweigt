import { useState } from "react";
import { m } from "~/paraglide/messages.js";
import { createBranch } from "~/server/fns/branches.ts";
import { Button } from "../ui/button.tsx";
import { TextField } from "../ui/field.tsx";
import { useBranchAction } from "./use-branch-action.ts";

type RepoKey = { owner: string; repo: string };

/**
 * Neuer Branch an einem Branch, Tag oder Commit (`POST …/branches`, CreateBranch in routers/api/v1/repo/branch.go);
 * vorbelegt mit dem Standard-Branch. Nach dem Anlegen bleibt das Formular offen und meldet den Namen.
 */
export function NewBranchForm({
  repoKey,
  defaultBranch,
  onClose,
}: {
  repoKey: RepoKey;
  defaultBranch: string;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState(defaultBranch);
  const create = useBranchAction(repoKey, (input: { name: string; from: string }) =>
    createBranch({ data: { ...repoKey, ...input } }),
  );
  const created = create.mutation.data?.ok && !create.mutation.isPending ? create.mutation.variables?.name : null;
  return (
    <form
      aria-label={m.branch_new()}
      className="flex flex-col gap-3 border-b border-border px-4 py-4"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutation.mutate(
          { name: name.trim(), from: from.trim() },
          { onSuccess: (result) => (result.ok ? setName("") : undefined) },
        );
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label={m.branch_name()}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={100}
          autoComplete="off"
          spellCheck={false}
        />
        <TextField
          label={m.branch_from()}
          value={from}
          onChange={(event) => setFrom(event.target.value)}
          required
          maxLength={255}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {create.error ? (
          <p role="alert" className="mr-auto text-deleted-foreground">
            {create.error}
          </p>
        ) : created ? (
          <p role="status" className="mr-auto text-muted-foreground">
            {m.branch_created({ name: created })}
          </p>
        ) : null}
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          {m.settings_cancel()}
        </Button>
        <Button type="submit" size="sm" disabled={create.mutation.isPending || name.trim() === ""}>
          {m.branch_create()}
        </Button>
      </div>
    </form>
  );
}

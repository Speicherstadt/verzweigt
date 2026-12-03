import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { isOrgName } from "~/lib/org.ts";
import { m } from "~/paraglide/messages.js";
import { deleteOrganization, renameOrganization } from "~/server/fns/org.ts";
import { Button } from "../ui/button.tsx";
import { TextField } from "../ui/field.tsx";
import { DangerBlock } from "./DangerZone.tsx";
import { FormFooter, SettingsPanel } from "./SettingsPanel.tsx";
import { useScopedAction } from "./use-settings-action.ts";

/**
 * Gefahrenzone der Organisation: umbenennen (POST /orgs/{org}/rename) und löschen (DELETE /orgs/{org}, Rename und
 * Delete in routers/api/v1/org/org.go). Beides verlangt den bisherigen Namen noch einmal. Danach stimmt kaum eine
 * geladene Abfrage mehr (Seite, Seitenleiste, Dashboard): Die Seite wechselt erst und lädt dann alles neu.
 */
export function OrgDangerZone({ org }: { org: string }) {
  return (
    <SettingsPanel title={m.settings_danger()} tone="danger">
      <div className="flex flex-col divide-y divide-border">
        <RenameOrg org={org} />
        <DeleteOrg org={org} />
      </div>
    </SettingsPanel>
  );
}

function ConfirmField({ org, value, onChange }: { org: string; value: string; onChange: (value: string) => void }) {
  return (
    <TextField
      label={m.settings_transfer_confirm({ name: org })}
      className="max-w-sm"
      value={value}
      autoComplete="off"
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function RenameOrg({ org }: { org: string }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [name, setName] = useState(org);
  const [confirm, setConfirm] = useState("");
  const rename = useScopedAction(
    [],
    (next: string) => renameOrganization({ data: { org, confirm, name: next } }),
    async (_data, next) => {
      await navigate({ to: "/org/$org/settings", params: { org: next } });
      await client.invalidateQueries();
    },
  );
  const trimmed = name.trim();
  const valid = isOrgName(trimmed);
  const ready = valid && trimmed !== org && confirm === org;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !rename.mutation.isPending) rename.mutation.mutate(trimmed);
  };
  return (
    <DangerBlock title={m.org_rename()} text={m.org_rename_text()}>
      <form onSubmit={submit} noValidate aria-label={m.org_rename()} className="flex flex-col gap-3">
        <TextField
          label={m.settings_new_name()}
          className="max-w-sm"
          value={name}
          maxLength={40}
          autoComplete="off"
          error={trimmed && !valid ? m.org_name_invalid() : null}
          onChange={(event) => setName(event.target.value)}
        />
        <ConfirmField org={org} value={confirm} onChange={setConfirm} />
        <FormFooter error={rename.error}>
          <Button type="submit" variant="danger" size="sm" disabled={!ready || rename.mutation.isPending}>
            {m.org_rename()}
          </Button>
        </FormFooter>
      </form>
    </DangerBlock>
  );
}

function DeleteOrg({ org }: { org: string }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [confirm, setConfirm] = useState("");
  const remove = useScopedAction(
    [],
    () => deleteOrganization({ data: { org, confirm } }),
    async () => {
      await navigate({ to: "/" });
      await client.invalidateQueries();
    },
  );
  const ready = confirm === org;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !remove.mutation.isPending) remove.mutation.mutate(undefined);
  };
  return (
    <DangerBlock title={m.org_delete()} text={m.org_delete_text()}>
      <form onSubmit={submit} noValidate aria-label={m.org_delete()} className="flex flex-col gap-3">
        <ConfirmField org={org} value={confirm} onChange={setConfirm} />
        <FormFooter error={remove.error}>
          <Button type="submit" variant="danger" size="sm" disabled={!ready || remove.mutation.isPending}>
            {m.org_delete()}
          </Button>
        </FormFooter>
      </form>
    </DangerBlock>
  );
}

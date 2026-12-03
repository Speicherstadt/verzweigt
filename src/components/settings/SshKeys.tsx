import { KeyRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { accountKey, type SshKey } from "~/lib/account.ts";
import { m } from "~/paraglide/messages.js";
import { removeSshKey, saveSshKey, sshKeySchema } from "~/server/fns/account-keys.ts";
import { EmptyState } from "../EmptyState.tsx";
import { useDraftGuard } from "../issue/use-draft-guard.ts";
import { RelativeTime } from "../RelativeTime.tsx";
import { Button } from "../ui/button.tsx";
import { TextAreaField, TextField } from "../ui/field.tsx";
import { ConfirmButton, FormFooter, SettingsPanel } from "./SettingsPanel.tsx";
import { useScopedAction } from "./use-settings-action.ts";

const KEYS = [accountKey("keys")] as const;

/** SSH-Schlüssel des Kontos: Zugriff per Git auf alle Repos, auf die die Person Zugriff hat */
export function SshKeys({ keys }: { keys: SshKey[] }) {
  const remove = useScopedAction(KEYS, (id: number) => removeSshKey({ data: { id } }));
  return (
    <SettingsPanel title={m.ssh_keys()} description={m.ssh_keys_text()}>
      {keys.length === 0 ? (
        <EmptyState icon={<KeyRound />} title={m.ssh_keys_empty()} />
      ) : (
        <ul aria-label={m.ssh_keys()} className="divide-y divide-border">
          {keys.map((key) => (
            <li key={key.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate font-medium">{key.title}</span>
                <code className="truncate font-code text-xs text-muted-foreground">{key.fingerprint}</code>
                <span className="text-xs text-muted-foreground">
                  {m.settings_key_added()} <RelativeTime iso={key.createdAt} />
                </span>
              </span>
              <ConfirmButton
                title={m.settings_key_remove_title({ title: key.title })}
                text={m.ssh_key_remove_text()}
                confirmLabel={m.settings_delete()}
                aria-label={m.settings_delete_named({ name: key.title })}
                disabled={remove.mutation.isPending}
                onConfirm={() => remove.mutation.mutate(key.id)}
              >
                {m.settings_delete()}
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
      {remove.error ? (
        <p role="alert" className="border-t border-border px-4 py-2.5 text-deleted-foreground">
          {remove.error}
        </p>
      ) : null}
      <AddSshKey />
    </SettingsPanel>
  );
}

function AddSshKey() {
  const [title, setTitle] = useState("");
  const [key, setKey] = useState("");
  const guard = useDraftGuard(key.trim() !== "");
  const add = useScopedAction(
    KEYS,
    (input: { title: string; key: string }) => saveSshKey({ data: input }),
    () => {
      guard.release();
      setTitle("");
      setKey("");
    },
  );
  const parsed = sshKeySchema.safeParse({ title, key });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (parsed.success && !add.mutation.isPending) add.mutation.mutate(parsed.data);
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 border-t border-border p-4">
      <h4 className="font-medium">{m.ssh_key_add()}</h4>
      <TextField
        label={m.settings_key_title()}
        className="max-w-sm"
        value={title}
        maxLength={255}
        autoComplete="off"
        onChange={(event) => setTitle(event.target.value)}
      />
      <TextAreaField
        label={m.settings_key()}
        hint={m.settings_key_hint()}
        value={key}
        spellCheck={false}
        className="[&_textarea]:font-code [&_textarea]:text-xs"
        onChange={(event) => setKey(event.target.value)}
      />
      <FormFooter error={add.error}>
        <Button type="submit" size="sm" disabled={!parsed.success || add.mutation.isPending}>
          {m.settings_key_add_action()}
        </Button>
      </FormFooter>
    </form>
  );
}

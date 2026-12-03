import type { QueryKey } from "@tanstack/react-query";
import { type ChangeEvent, useRef, useState } from "react";
import { AVATAR_TYPES, type AvatarProblem, avatarProblem } from "~/lib/account.ts";
import type { SettingsResult } from "~/lib/settings-types.ts";
import { m } from "~/paraglide/messages.js";
import { Avatar } from "../Avatar.tsx";
import { Button } from "../ui/button.tsx";
import { ConfirmButton, SettingsPanel } from "./SettingsPanel.tsx";
import { useScopedAction } from "./use-settings-action.ts";

const AVATAR_PROBLEM_TEXT: Record<Exclude<AvatarProblem, null>, () => string> = {
  type: m.avatar_problem_type,
  size: m.avatar_problem_size,
};

/** Liest die Datei als Base64 ohne „data:…;base64,“, wie POST /user/avatar und /orgs/{org}/avatar es erwarten */
function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Avatar hochladen oder entfernen, für die Person und für Organisationen (dann quadratisch); Forgejo schneidet das
 * Bild quadratisch zu und verkleinert es selbst. Nach Erfolg lädt alles unter `keys` neu.
 */
export function AvatarForm({
  src,
  name,
  square = false,
  keys,
  upload,
  remove,
}: {
  src: string;
  name: string;
  square?: boolean;
  keys: readonly QueryKey[];
  upload: (image: string) => Promise<SettingsResult>;
  remove: () => Promise<SettingsResult>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<AvatarProblem>(null);
  const uploadAction = useScopedAction(keys, async (file: File) => upload(await readBase64(file)));
  const removeAction = useScopedAction(keys, () => remove());
  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const found = avatarProblem(file);
    setProblem(found);
    if (!found) uploadAction.mutation.mutate(file);
  };
  const pending = uploadAction.mutation.isPending || removeAction.mutation.isPending;
  const error = problem ? AVATAR_PROBLEM_TEXT[problem]() : (uploadAction.error ?? removeAction.error);
  return (
    <SettingsPanel title={m.avatar_title()} description={m.avatar_text()}>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={src} name={name} size={64} square={square} />
          <input
            ref={input}
            type="file"
            accept={AVATAR_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={choose}
          />
          <Button variant="outline" size="sm" disabled={pending} onClick={() => input.current?.click()}>
            {m.avatar_upload()}
          </Button>
          <ConfirmButton
            title={m.avatar_remove_title()}
            text={m.avatar_remove_text()}
            confirmLabel={m.avatar_remove()}
            disabled={pending}
            onConfirm={() => {
              setProblem(null);
              removeAction.mutation.mutate();
            }}
          >
            {m.avatar_remove()}
          </ConfirmButton>
        </div>
        {error ? (
          <p role="alert" className="text-deleted-foreground">
            {error}
          </p>
        ) : uploadAction.done || removeAction.done ? (
          <p role="status" className="text-muted-foreground">
            {m.settings_saved()}
          </p>
        ) : null}
      </div>
    </SettingsPanel>
  );
}

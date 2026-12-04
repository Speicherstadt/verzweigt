import type { ReleaseInput } from "~/lib/release-types.ts";
import { m } from "~/paraglide/messages.js";
import { MarkdownEditor } from "../MarkdownEditor.tsx";
import { CheckboxField, TextField } from "../ui/field.tsx";

type RepoKey = { owner: string; repo: string };

/** Titel, Notizen und Vorabversion: gleich beim Anlegen und Bearbeiten; `draft` steuern die Knöpfe des Formulars */
export function ReleaseFields({
  repoKey,
  value,
  onChange,
  titlePlaceholder,
  titleRequired,
  onSubmitShortcut,
}: {
  repoKey: RepoKey;
  value: ReleaseInput;
  onChange: (value: ReleaseInput) => void;
  titlePlaceholder?: string;
  titleRequired?: boolean;
  onSubmitShortcut: () => void;
}) {
  return (
    <>
      <TextField
        label={m.release_title()}
        hint={titleRequired ? undefined : m.release_title_hint()}
        value={value.name}
        onChange={(event) => onChange({ ...value, name: event.target.value })}
        placeholder={titlePlaceholder}
        required={titleRequired}
        maxLength={255}
      />
      <MarkdownEditor
        {...repoKey}
        value={value.body}
        onChange={(body) => onChange({ ...value, body })}
        label={m.release_notes()}
        placeholder={m.release_notes_placeholder()}
        onSubmitShortcut={onSubmitShortcut}
      />
      <CheckboxField
        label={m.release_prerelease_label()}
        hint={m.release_prerelease_hint()}
        checked={value.prerelease}
        onChange={(event) => onChange({ ...value, prerelease: event.target.checked })}
      />
    </>
  );
}

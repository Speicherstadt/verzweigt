import { type ChangeEvent, useRef, useState } from "react";
import {
  AVATAR_TYPES,
  type AvatarProblem,
  accountKey,
  avatarProblem,
  changedProfile,
  PROFILE_LIMITS,
  type Profile,
  type ProfileOptions,
} from "~/lib/account.ts";
import { m } from "~/paraglide/messages.js";
import { profileSchema, removeAvatar, saveProfile, setAvatar } from "~/server/fns/account.ts";
import { Avatar } from "../Avatar.tsx";
import { useDraftGuard } from "../issue/use-draft-guard.ts";
import { Button } from "../ui/button.tsx";
import { CheckboxField, TextAreaField, TextField } from "../ui/field.tsx";
import { ConfirmButton, FormSection, SettingsPanel } from "./SettingsPanel.tsx";
import { useScopedAction } from "./use-settings-action.ts";

/** Name und Avatar stehen auch in der Sitzung (Kopfzeile); beide Schlüssel laden nach dem Speichern neu */
const PROFILE_KEYS = [accountKey("profile"), ["viewer"]] as const;

/**
 * Profil und Privatsphäre in einem Formular, wie die Profilseite in Forgejo; Speichern schickt nur geänderte Felder
 * (PATCH /user/settings). Kommt nach dem Speichern ein neuer Stand, übernimmt der Entwurf ihn.
 */
export function ProfileForm({ profile }: { profile: Profile }) {
  const savedKey = JSON.stringify(profile.options);
  const [base, setBase] = useState(savedKey);
  const [draft, setDraft] = useState(profile.options);
  if (base !== savedKey) {
    setBase(savedKey);
    setDraft(profile.options);
  }
  const changed = changedProfile(profile.options, draft);
  const dirty = Object.keys(changed).length > 0;
  useDraftGuard(dirty);
  const action = useScopedAction(PROFILE_KEYS, (next: Partial<ProfileOptions>) =>
    saveProfile({ data: { changed: next } }),
  );
  const [invalid, setInvalid] = useState(false);
  const set = <K extends keyof ProfileOptions>(field: K, value: ProfileOptions[K]) =>
    setDraft((current) => ({ ...current, [field]: value }));
  const submit = () => {
    const parsed = profileSchema.safeParse(changed);
    setInvalid(!parsed.success);
    if (parsed.success) action.mutation.mutate(parsed.data);
  };
  return (
    <FormSection
      title={m.settings_profile()}
      description={m.profile_text({ login: profile.login })}
      onSubmit={submit}
      dirty={dirty}
      pending={action.mutation.isPending}
      error={action.error}
      done={action.done}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label={m.profile_full_name()}
          value={draft.fullName}
          maxLength={PROFILE_LIMITS.fullName}
          autoComplete="name"
          onChange={(event) => set("fullName", event.target.value)}
        />
        <TextField
          label={m.profile_pronouns()}
          value={draft.pronouns}
          maxLength={PROFILE_LIMITS.pronouns}
          onChange={(event) => set("pronouns", event.target.value)}
        />
        <TextField
          label={m.settings_website()}
          type="url"
          inputMode="url"
          value={draft.website}
          maxLength={PROFILE_LIMITS.website}
          autoComplete="url"
          error={invalid ? m.settings_website_invalid() : null}
          onChange={(event) => set("website", event.target.value.trim())}
        />
        <TextField
          label={m.profile_location()}
          value={draft.location}
          maxLength={PROFILE_LIMITS.location}
          onChange={(event) => set("location", event.target.value)}
        />
      </div>
      <TextAreaField
        label={m.profile_bio()}
        value={draft.description}
        maxLength={PROFILE_LIMITS.description}
        onChange={(event) => set("description", event.target.value)}
      />
      <PrivacyFields draft={draft} set={set} />
    </FormSection>
  );
}

type SetField = <K extends keyof ProfileOptions>(field: K, value: ProfileOptions[K]) => void;

/** Was Forgejo anderen auf dem Profil verbirgt (hide_email, hide_pronouns, hide_activity) */
function PrivacyFields({ draft, set }: { draft: ProfileOptions; set: SetField }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-medium">{m.profile_privacy()}</legend>
      <CheckboxField
        label={m.profile_hide_email()}
        checked={draft.hideEmail}
        onChange={(event) => set("hideEmail", event.target.checked)}
      />
      <CheckboxField
        label={m.profile_hide_pronouns()}
        checked={draft.hidePronouns}
        onChange={(event) => set("hidePronouns", event.target.checked)}
      />
      <CheckboxField
        label={m.profile_hide_activity()}
        hint={m.profile_hide_activity_hint()}
        checked={draft.hideActivity}
        onChange={(event) => set("hideActivity", event.target.checked)}
      />
    </fieldset>
  );
}

const AVATAR_PROBLEM_TEXT: Record<Exclude<AvatarProblem, null>, () => string> = {
  type: m.avatar_problem_type,
  size: m.avatar_problem_size,
};

/** Liest die Datei als Base64 ohne „data:…;base64,“, wie POST /user/avatar es erwartet */
function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Avatar hochladen oder entfernen; Forgejo schneidet das Bild quadratisch zu und verkleinert es selbst */
export function AvatarForm({ profile }: { profile: Profile }) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<AvatarProblem>(null);
  const upload = useScopedAction(PROFILE_KEYS, async (file: File) =>
    setAvatar({ data: { image: await readBase64(file) } }),
  );
  const remove = useScopedAction(PROFILE_KEYS, () => removeAvatar());
  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const found = avatarProblem(file);
    setProblem(found);
    if (!found) upload.mutation.mutate(file);
  };
  const pending = upload.mutation.isPending || remove.mutation.isPending;
  const error = problem ? AVATAR_PROBLEM_TEXT[problem]() : (upload.error ?? remove.error);
  return (
    <SettingsPanel title={m.avatar_title()} description={m.avatar_text()}>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={profile.avatar} name={profile.login} size={64} />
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
              remove.mutation.mutate();
            }}
          >
            {m.avatar_remove()}
          </ConfirmButton>
        </div>
        {error ? (
          <p role="alert" className="text-deleted-foreground">
            {error}
          </p>
        ) : upload.done || remove.done ? (
          <p role="status" className="text-muted-foreground">
            {m.settings_saved()}
          </p>
        ) : null}
      </div>
    </SettingsPanel>
  );
}

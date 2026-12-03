import type { AccountEmail, BlockedUser, GpgKey, OAuthApp, ProfileOptions, SshKey } from "../lib/account.ts";
import type { components } from "./forgejo/schema.gen.ts";

/** Übersetzt Antworten von Forgejo zum eigenen Konto für die Oberfläche (src/lib/account.ts) */

type S = components["schemas"];

/** Go schreibt einen fehlenden Zeitpunkt als Jahr 1; Forgejo meint damit „läuft nicht ab“ */
const time = (value: string | undefined) => (!value || value.startsWith("0001-") ? "" : value);

export const toProfileOptions = (settings: S["UserSettings"]): ProfileOptions => ({
  fullName: settings.full_name ?? "",
  pronouns: settings.pronouns ?? "",
  website: settings.website ?? "",
  location: settings.location ?? "",
  description: settings.description ?? "",
  hideEmail: settings.hide_email ?? false,
  hidePronouns: settings.hide_pronouns ?? false,
  hideActivity: settings.hide_activity ?? false,
});

/** Nur die übergebenen Felder, als UserSettingsOptions; fehlende lässt Forgejo unverändert (optional.FromPtr) */
export function toSettingsOptions(changed: Partial<ProfileOptions>): S["UserSettingsOptions"] {
  return {
    full_name: changed.fullName,
    pronouns: changed.pronouns,
    website: changed.website,
    location: changed.location,
    description: changed.description,
    hide_email: changed.hideEmail,
    hide_pronouns: changed.hidePronouns,
    hide_activity: changed.hideActivity,
  };
}

export const toSshKey = (key: S["PublicKey"]): SshKey => ({
  id: key.id ?? 0,
  title: key.title ?? "",
  fingerprint: key.fingerprint ?? "",
  keyType: key.key_type ?? "",
  createdAt: key.created_at ?? "",
});

export const toGpgKey = (key: S["GPGKey"]): GpgKey => ({
  id: key.id ?? 0,
  keyId: key.key_id ?? "",
  emails: (key.emails ?? []).map((email) => ({ email: email.email ?? "", verified: email.verified ?? false })),
  verified: key.verified ?? false,
  canSign: key.can_sign ?? false,
  createdAt: time(key.created_at),
  expiresAt: time(key.expires_at),
});

/** Die Hauptadresse zuerst, dann wie Forgejo sie liefert */
export const toEmails = (emails: S["Email"][]): AccountEmail[] =>
  emails
    .map((email) => ({
      email: email.email ?? "",
      primary: email.primary ?? false,
      verified: email.verified ?? false,
    }))
    .sort((a, b) => Number(b.primary) - Number(a.primary));

export const toOAuthApp = (app: S["OAuth2Application"]): OAuthApp => ({
  id: app.id ?? 0,
  name: app.name ?? "",
  clientId: app.client_id ?? "",
  confidential: app.confidential_client ?? false,
  redirectUris: app.redirect_uris ?? [],
});

/**
 * Die Liste nennt nur die ID der blockierten Person (ListUserBlockedUsers in routers/api/v1/utils/block.go); Name und
 * Avatar kommen aus der Suche nach dieser ID. Fehlt die Person dort (gelöscht), bleibt sie mit ihrer ID stehen.
 */
export function toBlockedUser(entry: S["BlockedUser"], user: S["User"] | undefined): BlockedUser {
  const id = entry.block_id ?? 0;
  return {
    id,
    login: user?.login ?? `#${id}`,
    fullName: user?.full_name ?? "",
    avatar: user?.avatar_url ?? "",
    blockedAt: entry.created_at ?? "",
  };
}

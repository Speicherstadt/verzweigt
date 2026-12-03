/**
 * Konto der angemeldeten Person, gemeinsam für Server und Browser: Profil, SSH- und GPG-Schlüssel, E-Mail-Adressen,
 * OAuth2-Anwendungen und blockierte Personen. Alles liegt unter /user der API (routers/api/v1/api.go) und betrifft
 * nur die Person selbst.
 */

/** Anfang der Schlüssel in TanStack Query; ein Speichern lädt den Bereich neu */
export const accountKey = (part: "profile" | "keys" | "emails" | "applications" | "blocked") =>
  ["user-settings", part] as const;

/** Profil und Privatsphäre aus GET /user/settings (UserSettings in modules/structs/user.go) */
export type ProfileOptions = {
  fullName: string;
  pronouns: string;
  website: string;
  location: string;
  description: string;
  hideEmail: boolean;
  hidePronouns: boolean;
  hideActivity: boolean;
};

export type Profile = { login: string; avatar: string; options: ProfileOptions };

/** Längen wie UserSettingsOptions (binding:"MaxSize(…)") */
export const PROFILE_LIMITS = { fullName: 100, pronouns: 50, website: 255, location: 50, description: 255 } as const;

/** Nur die Felder, die sich gegenüber dem gespeicherten Stand geändert haben */
export function changedProfile(saved: ProfileOptions, draft: ProfileOptions): Partial<ProfileOptions> {
  return Object.fromEntries(
    (Object.keys(draft) as (keyof ProfileOptions)[])
      .filter((key) => draft[key] !== saved[key])
      .map((key) => [key, draft[key]]),
  ) as Partial<ProfileOptions>;
}

export type SshKey = { id: number; title: string; fingerprint: string; keyType: string; createdAt: string };

export type GpgKey = {
  id: number;
  keyId: string;
  emails: { email: string; verified: boolean }[];
  /** Mit Signatur bestätigt; sonst nur über eine bestätigte Adresse zugeordnet (AddGPGKey in models/asymkey/gpg_key_add.go) */
  verified: boolean;
  canSign: boolean;
  createdAt: string;
  /** Leer, wenn der Schlüssel nicht abläuft */
  expiresAt: string;
};

export type KeysPage = {
  ssh: SshKey[];
  gpg: GpgKey[];
  /** Text zum Signieren, falls keine Adresse des Schlüssels zum Konto passt (GET /user/gpg_key_token) */
  gpgToken: string;
};

export type AccountEmail = { email: string; primary: boolean; verified: boolean };

export type OAuthApp = { id: number; name: string; clientId: string; confidential: boolean; redirectUris: string[] };

/** Das Secret gibt Forgejo nur in der Antwort auf das Anlegen heraus (CreateOauth2Application in routers/api/v1/user/app.go) */
export type CreatedOAuthApp = { name: string; clientId: string; clientSecret: string };

export type BlockedUser = { id: number; login: string; fullName: string; avatar: string; blockedAt: string };

/** Eine Weiterleitungsadresse je Zeile; leere Zeilen und doppelte fallen weg */
export function parseRedirectUris(text: string): string[] {
  return [
    ...new Set(
      text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ];
}

/**
 * Höchstens 1 MiB, wie AVATAR_MAX_FILE_SIZE im Formular von Forgejo (services/forms/avatar.go); die API prüft die
 * Größe nicht, nur das Format (png, jpeg, gif, webp in modules/avatar/avatar.go)
 */
export const AVATAR_MAX_BYTES = 1_048_576;
export const AVATAR_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;

export type AvatarProblem = "type" | "size" | null;

export function avatarProblem(file: { type: string; size: number }): AvatarProblem {
  if (!(AVATAR_TYPES as readonly string[]).includes(file.type)) return "type";
  return file.size > AVATAR_MAX_BYTES ? "size" : null;
}

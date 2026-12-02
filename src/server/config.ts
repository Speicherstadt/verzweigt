import { z } from "zod";

/**
 * Konfiguration aus Umgebungsvariablen, beim ersten Zugriff mit Zod geprüft. Verzweigt hat keine Datenbank; alles,
 * was eine Instanz unterscheidet, steht hier (ARCHITECTURE.md, Aufbau).
 */
const schema = z.object({
  FORGEJO_URL: z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, "")),
  PUBLIC_URL: z
    .url({ protocol: /^https?$/ })
    .transform((url) => url.replace(/\/+$/, ""))
    .optional(),
  // Nur für POST /markdown, das Forgejo nicht ohne Anmeldung beantwortet; Scope read:misc genügt. Nie für Datenabrufe,
  // sonst sähen anonyme Besucher, was das Konto des Tokens sehen darf
  FORGEJO_RENDER_TOKEN: z.string().min(1).optional(),
  SESSION_SECRET: z.string().min(32).optional(),
  // OAuth2-Anwendung in Forgejo für die Anmeldung; mit PUBLIC_URL und SESSION_SECRET zusammen, sonst bleibt sie aus
  FORGEJO_OAUTH_CLIENT_ID: z.string().min(1).optional(),
  FORGEJO_OAUTH_CLIENT_SECRET: z.string().min(1).optional(),
  THEME: z.enum(["neutral", "speicherstadt"]).default("neutral"),
});

export type Config = z.infer<typeof schema>;

/** Liest und prüft die Variablen; ein Fehler nennt nur die Namen, keine Werte */
export function parseConfig(env: Record<string, string | undefined>): Config {
  const result = schema.safeParse(env);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Invalid configuration: ${names}`);
  }
  return result.data;
}

export type LoginConfig = { publicUrl: string; secret: string; clientId: string; clientSecret: string };

/**
 * Was die Anmeldung braucht, oder null, wenn eine der vier Variablen fehlt: Dann gibt es keinen Knopf „Anmelden“, und
 * Verzweigt bleibt anonym wie in Phase 1.
 */
export function loginConfig(env: Config): LoginConfig | null {
  const { PUBLIC_URL, SESSION_SECRET, FORGEJO_OAUTH_CLIENT_ID, FORGEJO_OAUTH_CLIENT_SECRET } = env;
  if (!PUBLIC_URL || !SESSION_SECRET || !FORGEJO_OAUTH_CLIENT_ID || !FORGEJO_OAUTH_CLIENT_SECRET) return null;
  return {
    publicUrl: PUBLIC_URL,
    secret: SESSION_SECRET,
    clientId: FORGEJO_OAUTH_CLIENT_ID,
    clientSecret: FORGEJO_OAUTH_CLIENT_SECRET,
  };
}

let cached: Config | undefined;

export function config(): Config {
  cached ??= parseConfig(process.env);
  return cached;
}

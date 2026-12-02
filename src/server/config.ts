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

let cached: Config | undefined;

export function config(): Config {
  cached ??= parseConfig(process.env);
  return cached;
}

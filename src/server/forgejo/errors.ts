/**
 * Fehler beim Abruf aus Forgejo als Werte. Die Seiten unterscheiden wenige Fälle (ARCHITECTURE.md, Sicherheit):
 * nicht gefunden, nicht erlaubt (privat), gedrosselt (429, etwa die Suche auf Codeberg) und nicht erreichbar. Details stehen im Server-Log, nie in der Antwort.
 */
export type ForgejoErrorCode = "not_found" | "forbidden" | "rate_limited" | "unavailable";

export type Result<T> = { ok: true; data: T; total?: number } | { ok: false; error: ForgejoErrorCode };

/** Ordnet einen HTTP-Status von Forgejo einem der Fälle zu */
export function errorFromStatus(status: number): ForgejoErrorCode {
  if (status === 404 || status === 422) return "not_found";
  if (status === 401 || status === 403) return "forbidden";
  if (status === 429) return "rate_limited";
  return "unavailable";
}

/** Präfix der Fehlermeldung, an dem die Fehlerseite den Fall erkennt (auch nach der Serialisierung von SSR) */
export const ERROR_PREFIX = "forgejo:";

const CODES: ForgejoErrorCode[] = ["not_found", "forbidden", "rate_limited", "unavailable"];

export function errorCodeOf(error: unknown): ForgejoErrorCode | undefined {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (!message.startsWith(ERROR_PREFIX)) return undefined;
  const code = message.slice(ERROR_PREFIX.length);
  return CODES.includes(code as ForgejoErrorCode) ? (code as ForgejoErrorCode) : undefined;
}

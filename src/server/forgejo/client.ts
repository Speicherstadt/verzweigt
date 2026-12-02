import createClient from "openapi-fetch";
import { hasDotSegment } from "../../lib/paths.ts";
import { config } from "../config.ts";
import { errorFromStatus, type Result } from "./errors.ts";
import type { paths } from "./schema.gen.ts";

/** Zeit, nach der eine Anfrage an Forgejo als „nicht erreichbar“ gilt */
const TIMEOUT_MS = 15_000;

let client: ReturnType<typeof createClient<paths>> | undefined;

/**
 * Typisierter Client für /api/v1 der konfigurierten Instanz; nur auf dem Server. Phase 1 fragt anonym, mit den
 * Rechten eines Besuchers ohne Anmeldung; ab Phase 2 kommt das Token der angemeldeten Person je Anfrage dazu.
 */
export function forgejo() {
  if (!client) {
    client = createClient<paths>({
      baseUrl: `${config().FORGEJO_URL}/api/v1`,
      fetch: (request) => fetch(request, { signal: AbortSignal.timeout(TIMEOUT_MS) }),
    });
  }
  return client;
}

type Fetched<T> = { data?: T; error?: unknown; response: Response };

/**
 * Macht aus einer Antwort von openapi-fetch ein Result. Netzwerkfehler und Zeitüberschreitung werden „unavailable“;
 * die Gesamtzahl aus x-total-count wird für die Paginierung mitgegeben.
 */
export async function call<T>(request: () => Promise<Fetched<T>>): Promise<Result<T>> {
  try {
    const { data, response } = await request();
    if (!response.ok || data === undefined) {
      if (response.status >= 500) console.error(`Forgejo ${response.status} ${response.url}`);
      return { ok: false, error: errorFromStatus(response.status) };
    }
    const total = Number(response.headers.get("x-total-count"));
    return { ok: true, data, ...(Number.isFinite(total) && response.headers.has("x-total-count") ? { total } : {}) };
  } catch (error) {
    console.error("Forgejo unreachable:", error instanceof Error ? error.message : error);
    return { ok: false, error: "unavailable" };
  }
}

/** Rohe Antwort (Dateien, Diffs) mit derselben Fehlerzuordnung */
export async function fetchRaw(path: string, init?: RequestInit): Promise<Result<Response>> {
  // Pfade aus der URL nie über „..“ aus /repos/{owner}/{repo}/… hinaus (fetch normalisiert die Segmente)
  if (hasDotSegment(path.split("?", 1)[0] ?? "")) return { ok: false, error: "not_found" };
  try {
    const response = await fetch(`${config().FORGEJO_URL}/api/v1${path}`, {
      ...init,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return { ok: false, error: errorFromStatus(response.status) };
    return { ok: true, data: response };
  } catch (error) {
    console.error("Forgejo unreachable:", error instanceof Error ? error.message : error);
    return { ok: false, error: "unavailable" };
  }
}

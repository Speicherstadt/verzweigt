import { notFound } from "@tanstack/react-router";
import { ERROR_PREFIX, type Result } from "../forgejo/errors.ts";

/**
 * Macht aus einem Result den Wert oder wirft: „nicht gefunden“ als notFound() des Routers (404-Seite), alles andere
 * als Fehler mit Code, den die Fehlerseite erkennt (src/components/ErrorState.tsx).
 */
export function unwrap<T>(result: Result<T>): T {
  if (result.ok) return result.data;
  if (result.error === "not_found") throw notFound();
  throw new Error(`${ERROR_PREFIX}${result.error}`);
}

/** Wie unwrap, mit der Gesamtzahl aus x-total-count */
export function unwrapPage<T>(result: Result<T>): { data: T; total: number } {
  const data = unwrap(result);
  return { data, total: result.ok ? (result.total ?? 0) : 0 };
}

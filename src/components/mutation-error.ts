import { m } from "~/paraglide/messages.js";
import { errorCodeOf } from "~/server/forgejo/errors.ts";

/** Meldung zu einem fehlgeschlagenen Schreibvorgang, ohne interne Details (wie die Fehlerseiten) */
export function mutationErrorText(error: unknown): string {
  const code = errorCodeOf(error);
  if (code === "forbidden") return m.action_error_forbidden();
  if (code === "not_found") return m.action_error_not_found();
  if (code === "rate_limited") return m.action_error_rate_limited();
  return m.action_error_unavailable();
}

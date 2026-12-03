import { useMutation, useQueryClient } from "@tanstack/react-query";
import { m } from "~/paraglide/messages.js";
import type { ActionResult } from "~/server/action-calls.ts";
import type { ActionFailure } from "~/server/actions.ts";
import { mutationErrorText } from "../mutation-error.ts";

const FAILURE_TEXT: Record<ActionFailure, () => string> = {
  not_done: m.actions_failed_not_done,
  forbidden: m.actions_failed_forbidden,
  not_found: m.actions_failed_not_found,
  unknown: m.actions_failed_unknown,
};

/**
 * Neu starten oder Abbrechen; danach lädt die Seite Lauf, Liste und Logs neu, statt den Stand im Browser nachzubauen.
 * `error` ist der Text zu einem abgelehnten oder gescheiterten Aufruf; `texts` ersetzt einzelne davon.
 */
export function useRunAction<T>(
  { owner, repo, number }: { owner: string; repo: string; number: number },
  action: (variables: T) => Promise<ActionResult>,
  texts: Partial<Record<ActionFailure, () => string>> = {},
) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: action,
    onSuccess: (result) =>
      result.ok
        ? Promise.all([
            client.invalidateQueries({ queryKey: ["action-run", owner, repo, number] }),
            client.invalidateQueries({ queryKey: ["action-runs", owner, repo] }),
            client.invalidateQueries({ queryKey: ["job-log", owner, repo] }),
          ])
        : undefined,
  });
  const error = mutation.error
    ? mutationErrorText(mutation.error)
    : mutation.data && !mutation.data.ok
      ? (texts[mutation.data.reason] ?? FAILURE_TEXT[mutation.data.reason])()
      : null;
  return { mutation, error };
}

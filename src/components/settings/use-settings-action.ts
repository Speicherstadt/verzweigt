import { type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import type { SettingsResult } from "~/lib/settings-types.ts";
import { mutationErrorText } from "../mutation-error.ts";
import { SETTINGS_FAILURE_TEXT } from "./failure-text.ts";

type RepoKey = { owner: string; repo: string };

/**
 * Ein Schreibvorgang in Einstellungen. Nach Erfolg lädt die Seite alles unter `keys` neu, statt den Stand im Browser
 * nachzubauen; `onDone` läuft danach (etwa eine Weiterleitung nach dem Umbenennen). `error` ist der Text zu einer
 * Ablehnung oder einem Fehler, `done`, dass der letzte Aufruf geklappt hat.
 */
export function useScopedAction<V, T = undefined>(
  keys: readonly QueryKey[],
  action: (variables: V) => Promise<SettingsResult<T>>,
  onDone?: (data: T, variables: V) => unknown,
) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: action,
    onSuccess: async (result, variables) => {
      if (!result.ok) return;
      await Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
      await onDone?.(result.data, variables);
    },
  });
  const error = mutation.error
    ? mutationErrorText(mutation.error)
    : mutation.data && !mutation.data.ok
      ? SETTINGS_FAILURE_TEXT[mutation.data.reason]()
      : null;
  const done = Boolean(mutation.data?.ok) && !mutation.isPending;
  return { mutation, error, done };
}

/** Ein Schreibvorgang in den Einstellungen eines Repos; lädt danach die Einstellungen und das Repo neu */
export function useSettingsAction<V, T = undefined>(
  { owner, repo }: RepoKey,
  action: (variables: V) => Promise<SettingsResult<T>>,
  onDone?: (data: T, variables: V) => unknown,
) {
  return useScopedAction(
    [
      ["settings", owner, repo],
      ["repo", owner, repo],
    ],
    action,
    onDone,
  );
}

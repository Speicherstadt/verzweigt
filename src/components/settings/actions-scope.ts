import { type ActionsScope, actionsScopeKey, type NameProblem } from "~/lib/actions-settings.ts";
import type { SettingsResult } from "~/lib/settings-types.ts";
import { m } from "~/paraglide/messages.js";
import { useScopedAction } from "./use-settings-action.ts";

/** Ein Schreibvorgang für Secrets, Variablen oder Runner; lädt danach die Liste der Ebene neu */
export function useActionsAction<V, T = undefined>(
  scope: ActionsScope,
  action: (variables: V) => Promise<SettingsResult<T>>,
  onDone?: (data: T, variables: V) => unknown,
) {
  return useScopedAction([actionsScopeKey(scope)], action, onDone);
}

export const NAME_PROBLEM_TEXT: Record<Exclude<NameProblem, null>, () => string> = {
  invalid: m.actions_name_invalid,
  reserved: m.actions_name_reserved,
};

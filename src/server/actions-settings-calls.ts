import type { ActionsScope, ActionsSettings, RegisteredRunner } from "../lib/actions-settings.ts";
import type { SettingsResult } from "../lib/settings-types.ts";
import { actionsBase, toActionRunner, toActionSecret, toActionVariable } from "./actions-settings.ts";
import { call, forgejo } from "./forgejo/client.ts";
import type { Result } from "./forgejo/errors.ts";
import { settingsCall } from "./settings-calls.ts";

/**
 * Aufrufe an Forgejo für Secrets, Variablen und Runner, auf allen drei Ebenen. Die Antworten sind überall dieselben
 * (addActionsRoutes in routers/api/v1/api.go); typisiert sind die Aufrufe über die Pfade unter /user, der Anfang des
 * Pfads kommt aus actionsBase.
 */

/** Höchstens so viele je Liste; Forgejo begrenzt eine Seite auf MAX_RESPONSE_ITEMS (50) */
const LIMIT = 50;

const NO_CONTENT = { parseAs: "text" } as const;

export async function loadActionsSettings(scope: ActionsScope): Promise<Result<ActionsSettings>> {
  const base = actionsBase(scope);
  const query = { limit: LIMIT };
  const [secrets, variables, runners] = await Promise.all([
    call(() => forgejo().GET(`${base}/secrets` as "/user/actions/secrets", { params: { query } })),
    call(() => forgejo().GET(`${base}/variables` as "/user/actions/variables", { params: { query } })),
    call(() =>
      forgejo().GET(`${base}/runners` as "/user/actions/runners", { params: { query: { ...query, visible: true } } }),
    ),
  ]);
  if (!secrets.ok) return secrets;
  if (!variables.ok) return variables;
  if (!runners.ok) return runners;
  return {
    ok: true,
    data: {
      secrets: secrets.data.map(toActionSecret),
      variables: variables.data.map(toActionVariable),
      runners: runners.data.map((runner) => toActionRunner(runner, scope)),
    },
  };
}

/** Anlegen und Überschreiben sind derselbe Aufruf (CreateOrUpdateSecret in services/secrets/secrets.go) */
export const putSecret = (scope: ActionsScope, name: string, value: string): Promise<SettingsResult> =>
  settingsCall(() =>
    forgejo().PUT(`${actionsBase(scope)}/secrets/{secretname}` as "/user/actions/secrets/{secretname}", {
      params: { path: { secretname: name } },
      body: { data: value },
      ...NO_CONTENT,
    }),
  );

export const deleteSecret = (scope: ActionsScope, name: string): Promise<SettingsResult> =>
  settingsCall(() =>
    forgejo().DELETE(`${actionsBase(scope)}/secrets/{secretname}` as "/user/actions/secrets/{secretname}", {
      params: { path: { secretname: name } },
      ...NO_CONTENT,
    }),
  );

const variablePath = (scope: ActionsScope) =>
  `${actionsBase(scope)}/variables/{variablename}` as "/user/actions/variables/{variablename}";

export const createVariable = (scope: ActionsScope, name: string, value: string): Promise<SettingsResult> =>
  settingsCall(() =>
    forgejo().POST(variablePath(scope), {
      params: { path: { variablename: name } },
      body: { value },
      ...NO_CONTENT,
    }),
  );

/** Umbenennen geht mit demselben Aufruf (UpdateVariableOption.name) */
export const updateVariable = (
  scope: ActionsScope,
  name: string,
  next: { name: string; value: string },
): Promise<SettingsResult> =>
  settingsCall(() =>
    forgejo().PUT(variablePath(scope), {
      params: { path: { variablename: name } },
      body: next,
      ...NO_CONTENT,
    }),
  );

export const deleteVariable = (scope: ActionsScope, name: string): Promise<SettingsResult> =>
  settingsCall(() =>
    forgejo().DELETE(variablePath(scope), { params: { path: { variablename: name } }, ...NO_CONTENT }),
  );

/**
 * Registriert einen Runner (RegisterRunner in routers/api/v1/shared/runners.go). Das ersetzt das Registrierungstoken,
 * das seit Forgejo 15 veraltet ist; UUID und Token kommen nur in dieser Antwort.
 */
export const registerRunner = (
  scope: ActionsScope,
  input: { name: string; description: string; ephemeral: boolean },
): Promise<SettingsResult<RegisteredRunner>> =>
  settingsCall(
    () => forgejo().POST(`${actionsBase(scope)}/runners` as "/user/actions/runners", { body: input }),
    (_response, data) => {
      const body = (data ?? {}) as { id?: number; uuid?: string; token?: string };
      return { id: body.id ?? 0, uuid: body.uuid ?? "", token: body.token ?? "" };
    },
  );

export const deleteRunner = (scope: ActionsScope, id: number): Promise<SettingsResult> =>
  settingsCall(() =>
    forgejo().DELETE(`${actionsBase(scope)}/runners/{runner_id}` as "/user/actions/runners/{runner_id}", {
      params: { path: { runner_id: String(id) } },
      ...NO_CONTENT,
    }),
  );

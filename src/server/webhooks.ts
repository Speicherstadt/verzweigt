import {
  eventsFromApi,
  eventsToApi,
  type HookScope,
  type PushMirror,
  type PushMirrorInput,
  type Webhook,
  type WebhookInput,
  webhookEditable,
} from "../lib/webhooks.ts";
import type { components } from "./forgejo/schema.gen.ts";

/** Übersetzt Webhooks und Push-Mirrors zwischen Forgejo und der Oberfläche */

type S = components["schemas"];

/**
 * Der Pfad der API bis /hooks. Owner, Repo und Organisation sind vorher als Name geprüft (slugSchema), damit kein „..“
 * aus dem Pfad führt; die Antworten sind auf beiden Ebenen dieselben (routers/api/v1/utils/hook.go).
 */
export function hooksBase(scope: HookScope): string {
  return scope.kind === "repo"
    ? `/repos/${encodeURIComponent(scope.owner)}/${encodeURIComponent(scope.repo)}/hooks`
    : `/orgs/${encodeURIComponent(scope.org)}/hooks`;
}

export const toWebhook = (hook: S["Hook"]): Webhook => ({
  id: hook.id ?? 0,
  type: hook.type ?? "",
  url: hook.url ?? hook.config?.url ?? "",
  contentType: hook.content_type === "form" ? "form" : "json",
  events: eventsFromApi(hook.events ?? []),
  branchFilter: hook.branch_filter ?? "",
  active: hook.active ?? false,
  updatedAt: hook.updated_at ?? "",
  editable: webhookEditable(hook.type ?? "", hook.events ?? []),
});

/** Text für POST …/hooks; Forgejo verlangt url und content_type in config (checkCreateHookOption) */
export function toCreateHookOption(type: string, input: WebhookInput, secret: string): S["CreateHookOption"] {
  return {
    type: type as S["CreateHookOption"]["type"],
    config: { url: input.url, content_type: input.contentType, ...(secret ? { secret } : {}) },
    events: eventsToApi(input.mode, input.events),
    branch_filter: input.branchFilter,
    active: input.active,
  };
}

/**
 * Text für PATCH …/hooks/{id}. editHook setzt den Authorization-Header immer neu (SetHeaderAuthorization); Verzweigt
 * bearbeitet ihn nicht und schickt den bisherigen mit, damit er nicht verloren geht. Das Secret ändert editHook nicht.
 */
export function toEditHookOption(input: WebhookInput, authorizationHeader: string): S["EditHookOption"] {
  return {
    config: { url: input.url, content_type: input.contentType },
    events: eventsToApi(input.mode, input.events),
    branch_filter: input.branchFilter,
    active: input.active,
    authorization_header: authorizationHeader,
  };
}

/** Ein Zeitpunkt aus einem Unix-Zeitstempel, der 0 sein kann (noch nie): dann leer statt 1970 */
export const realTime = (iso: string | undefined): string => (iso && Date.parse(iso) > 0 ? iso : "");

export const toPushMirror = (mirror: S["PushMirror"]): PushMirror => ({
  remoteName: mirror.remote_name ?? "",
  address: mirror.remote_address ?? "",
  interval: mirror.interval ?? "",
  syncOnCommit: mirror.sync_on_commit ?? false,
  lastUpdate: realTime(mirror.last_update),
  lastError: mirror.last_error ?? "",
  createdAt: mirror.created ?? "",
});

export const toCreatePushMirrorOption = (input: PushMirrorInput): S["CreatePushMirrorOption"] => ({
  remote_address: input.address,
  remote_username: input.username,
  remote_password: input.password,
  interval: input.interval,
  sync_on_commit: input.syncOnCommit,
});

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SettingsResult } from "../../lib/settings-types.ts";
import {
  canTestHooks,
  HOOK_CONTENT_TYPES,
  HOOK_EVENT_MODES,
  HOOK_EVENTS,
  HOOK_TYPES,
  type Webhook,
} from "../../lib/webhooks.ts";
import { currentSession } from "../auth/session.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { settingsCall } from "../settings-calls.ts";
import { hooksBase, toCreateHookOption, toEditHookOption, toWebhook } from "../webhooks.ts";
import { slugSchema } from "./settings-actions.ts";
import { unwrap } from "./shared.ts";

/**
 * Webhooks eines Repos oder einer Organisation im Namen der angemeldeten Person. Forgejo verlangt am Repo
 * Admin-Rechte (reqAdmin), an der Organisation Owner (reqOrgOwnership), und eingeschaltete Webhooks
 * (reqWebhooksEnabled in routers/api/v1/api.go); ohne Rechte ergibt das Lesen „nicht gefunden“. Typisiert sind die
 * Aufrufe über die Pfade unter /user/hooks, deren Antworten dieselben sind; den Anfang des Pfads gibt hooksBase.
 */

async function requireSession() {
  if (!(await currentSession())) unwrap({ ok: false, error: "not_found" });
}

const NO_CONTENT = { parseAs: "text" } as const;

export const hookScopeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("repo"), owner: slugSchema, repo: slugSchema }),
  z.object({ kind: z.literal("org"), org: slugSchema }),
]);

/** Forgejo nimmt nur http und https (IsValidURL in modules/validation/helpers.go) */
export const webhookSchema = z.object({
  url: z.url({ protocol: /^https?$/ }).max(2048),
  contentType: z.enum(HOOK_CONTENT_TYPES),
  mode: z.enum(HOOK_EVENT_MODES),
  events: z.array(z.enum(HOOK_EVENTS)).max(HOOK_EVENTS.length),
  branchFilter: z.string().trim().max(1024),
  active: z.boolean(),
});

const scopeSchema = z.object({ scope: hookScopeSchema });
const idSchema = scopeSchema.extend({ id: z.number().int().min(1) });

const listPath = (base: string) => base as "/user/hooks";
const hookPath = (base: string) => `${base}/{id}` as "/user/hooks/{id}";

export const listWebhooks = createServerFn({ method: "GET" })
  .validator(scopeSchema)
  .handler(async ({ data }): Promise<Webhook[]> => {
    await requireSession();
    const base = hooksBase(data.scope);
    const result = await call(() => forgejo().GET(listPath(base), { params: { query: { limit: 50 } } }));
    if (!result.ok && result.error === "forbidden") return unwrap<never>({ ok: false, error: "not_found" });
    return unwrap(result).map(toWebhook);
  });

/** Das Secret signiert die Zustellungen; Forgejo gibt es nicht wieder heraus und ändert es nur beim Anlegen */
export const createWebhook = createServerFn({ method: "POST" })
  .validator(scopeSchema.extend({ type: z.enum(HOOK_TYPES), hook: webhookSchema, secret: z.string().max(1024) }))
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    return settingsCall(() =>
      forgejo().POST(listPath(hooksBase(data.scope)), {
        body: toCreateHookOption(data.type, data.hook, data.secret),
      }),
    );
  });

export const editWebhook = createServerFn({ method: "POST" })
  .validator(idSchema.extend({ hook: webhookSchema }))
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    const path = hookPath(hooksBase(data.scope));
    const params = { path: { id: data.id } };
    const current = await call(() => forgejo().GET(path, { params }));
    if (!current.ok) return { ok: false, reason: current.error === "forbidden" ? "forbidden" : "not_found" };
    return settingsCall(() =>
      forgejo().PATCH(path, {
        params,
        body: toEditHookOption(data.hook, current.data.authorization_header ?? ""),
      }),
    );
  });

export const deleteWebhook = createServerFn({ method: "POST" })
  .validator(idSchema)
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    return settingsCall(() =>
      forgejo().DELETE(hookPath(hooksBase(data.scope)), { params: { path: { id: data.id } }, ...NO_CONTENT }),
    );
  });

/**
 * Schickt ein Push-Ereignis mit dem letzten Commit des Standard-Branches (TestHook in routers/api/v1/repo/hook.go).
 * Forgejo stellt es im Hintergrund zu und meldet nur, dass es angenommen ist; in einem leeren Repo schickt es nichts.
 * Nur am Repo: Für Hooks einer Organisation hat die API keinen Test (canTestHooks in src/lib/webhooks.ts).
 */
export const testWebhook = createServerFn({ method: "POST" })
  .validator(idSchema)
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    const { scope } = data;
    if (!canTestHooks(scope)) return { ok: false, reason: "not_found" };
    return settingsCall(() =>
      forgejo().POST("/repos/{owner}/{repo}/hooks/{id}/tests", {
        params: { path: { owner: scope.owner, repo: scope.repo, id: data.id } },
        ...NO_CONTENT,
      }),
    );
  });

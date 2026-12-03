import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SettingsResult } from "../../lib/settings-types.ts";
import { DURATION, type PushMirror } from "../../lib/webhooks.ts";
import { currentSession } from "../auth/session.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { settingsCall } from "../settings-calls.ts";
import { toCreatePushMirrorOption, toPushMirror } from "../webhooks.ts";
import { repoSchema } from "./settings-actions.ts";
import { unwrap } from "./shared.ts";

/**
 * Mirrors eines Repos im Namen der angemeldeten Person: Push-Mirrors (reqAdmin) und der Abgleich eines Pull-Mirrors
 * (reqRepoWriter, routers/api/v1/api.go). Forgejo prüft die Rechte; Ablehnungen kommen als Grund zurück.
 */

async function requireSession() {
  if (!(await currentSession())) unwrap({ ok: false, error: "not_found" });
}

const NO_CONTENT = { parseAs: "text" } as const;

/** Go-Dauer; Forgejo verlangt mindestens [mirror] MIN_INTERVAL (10m) oder 0 für „aus“ */
const interval = z.string().trim().max(32).regex(DURATION);

/** http(s) mit Benutzer und Passwort oder Token; SSH-Schlüssel erzeugt Verzweigt nicht (use_ssh) */
export const pushMirrorSchema = z.object({
  address: z.url({ protocol: /^https?$/ }).max(2048),
  username: z.string().max(255),
  password: z.string().max(4096),
  interval,
  syncOnCommit: z.boolean(),
});

export const listPushMirrors = createServerFn({ method: "GET" })
  .validator(repoSchema)
  .handler(async ({ data }): Promise<PushMirror[]> => {
    await requireSession();
    const result = await call(() =>
      forgejo().GET("/repos/{owner}/{repo}/push_mirrors", { params: { path: data, query: { limit: 50 } } }),
    );
    if (!result.ok && result.error === "forbidden") return unwrap<never>({ ok: false, error: "not_found" });
    return unwrap(result).map(toPushMirror);
  });

export const addPushMirror = createServerFn({ method: "POST" })
  .validator(repoSchema.extend(pushMirrorSchema.shape))
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    const { owner, repo, ...input } = data;
    return settingsCall(() =>
      forgejo().POST("/repos/{owner}/{repo}/push_mirrors", {
        params: { path: { owner, repo } },
        body: toCreatePushMirrorOption(input),
      }),
    );
  });

export const removePushMirror = createServerFn({ method: "POST" })
  .validator(repoSchema.extend({ name: z.string().trim().min(1).max(255) }))
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    return settingsCall(() =>
      forgejo().DELETE("/repos/{owner}/{repo}/push_mirrors/{name}", {
        params: { path: { owner: data.owner, repo: data.repo, name: data.name } },
        ...NO_CONTENT,
      }),
    );
  });

/**
 * Gleicht alle Push-Mirrors jetzt ab, nacheinander und vor der Antwort (PushMirrorSync in
 * routers/api/v1/repo/mirror.go); scheitert einer, antwortet Forgejo mit 500
 */
export const syncPushMirrors = createServerFn({ method: "POST" })
  .validator(repoSchema)
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    return settingsCall(() =>
      forgejo().POST("/repos/{owner}/{repo}/push_mirrors-sync", { params: { path: data }, ...NO_CONTENT }),
    );
  });

/** Stellt einen Pull-Mirror in die Warteschlange (MirrorSync); der Abgleich läuft danach im Hintergrund */
export const syncPullMirror = createServerFn({ method: "POST" })
  .validator(repoSchema)
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    return settingsCall(() =>
      forgejo().POST("/repos/{owner}/{repo}/mirror-sync", { params: { path: data }, ...NO_CONTENT }),
    );
  });

/** Abstand eines Pull-Mirrors über PATCH /repos/{owner}/{repo} (mirror_interval, updateMirror in repo.go) */
export const setMirrorInterval = createServerFn({ method: "POST" })
  .validator(repoSchema.extend({ interval }))
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    return settingsCall(() =>
      forgejo().PATCH("/repos/{owner}/{repo}", {
        params: { path: { owner: data.owner, repo: data.repo } },
        body: { mirror_interval: data.interval },
      }),
    );
  });

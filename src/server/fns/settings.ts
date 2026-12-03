import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type {
  BranchRule,
  CollaborationPage,
  DeployKey,
  RepoSettings,
  TagRule,
  UserSuggestion,
} from "../../lib/settings-types.ts";
import type { Viewer } from "../../lib/types.ts";
import { currentSession } from "../auth/session.ts";
import { call, forgejo } from "../forgejo/client.ts";
import type { Result } from "../forgejo/errors.ts";
import { toBranchRule, toDeployKey, toTagRule } from "../settings.ts";
import { loadCollaboration, loadRepoSettings } from "../settings-calls.ts";
import { unwrap } from "./shared.ts";

/**
 * Lesende Aufrufe für die Einstellungen eines Repos. Forgejo verlangt für Deploy Keys, Branch- und Tag-Schutz
 * Admin-Rechte (reqAdmin in routers/api/v1/api.go); ohne sie ergibt jeder Aufruf „nicht gefunden“ wie im Forgejo-UI.
 */

const name = z.string().min(1).max(100);
const repoSchema = z.object({ owner: name, repo: name });

async function requireViewer(): Promise<Viewer> {
  const session = await currentSession();
  if (!session) return unwrap<never>({ ok: false, error: "not_found" });
  return session.viewer;
}

/** Ein abgelehnter Lesezugriff (403) heißt hier: keine Admin-Rechte, also wie Forgejo „nicht gefunden“ */
function adminOnly<T>(result: Result<T>): T {
  if (!result.ok && result.error === "forbidden") return unwrap<never>({ ok: false, error: "not_found" });
  return unwrap(result);
}

export const getRepoSettings = createServerFn({ method: "GET" })
  .validator(repoSchema)
  .handler(async ({ data }): Promise<RepoSettings> => unwrap(await loadRepoSettings(data, await requireViewer())));

export const getCollaboration = createServerFn({ method: "GET" })
  .validator(repoSchema)
  .handler(
    async ({ data }): Promise<CollaborationPage> => adminOnly(await loadCollaboration(data, await requireViewer())),
  );

export const listDeployKeys = createServerFn({ method: "GET" })
  .validator(repoSchema)
  .handler(async ({ data }): Promise<DeployKey[]> => {
    await requireViewer();
    const result = await call(() =>
      forgejo().GET("/repos/{owner}/{repo}/keys", { params: { path: data, query: { limit: 50 } } }),
    );
    return adminOnly(result).map(toDeployKey);
  });

export const listBranchRules = createServerFn({ method: "GET" })
  .validator(repoSchema)
  .handler(async ({ data }): Promise<BranchRule[]> => {
    await requireViewer();
    const result = await call(() =>
      forgejo().GET("/repos/{owner}/{repo}/branch_protections", { params: { path: data } }),
    );
    return adminOnly(result).map(toBranchRule);
  });

export const listTagRules = createServerFn({ method: "GET" })
  .validator(repoSchema)
  .handler(async ({ data }): Promise<TagRule[]> => {
    await requireViewer();
    const result = await call(() => forgejo().GET("/repos/{owner}/{repo}/tag_protections", { params: { path: data } }));
    return adminOnly(result).map(toTagRule);
  });

/** Vorschläge für Benutzernamen (GET /users/search); Forgejo sucht in Login und vollem Namen */
export const searchUsers = createServerFn({ method: "GET" })
  .validator(z.object({ q: z.string().trim().min(1).max(100) }))
  .handler(async ({ data }): Promise<UserSuggestion[]> => {
    await requireViewer();
    const result = await call(() => forgejo().GET("/users/search", { params: { query: { q: data.q, limit: 8 } } }));
    if (!result.ok) return [];
    return (result.data.data ?? []).map((user) => ({
      login: user.login ?? "",
      fullName: user.full_name ?? "",
      avatar: user.avatar_url ?? "",
    }));
  });

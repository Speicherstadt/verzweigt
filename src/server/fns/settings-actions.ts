import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { type SettingsResult, UPDATE_STYLES } from "../../lib/settings-types.ts";
import { MERGE_STYLES } from "../../lib/types.ts";
import { currentSession } from "../auth/session.ts";
import { forgejo } from "../forgejo/client.ts";
import { toEditRepoOption } from "../settings.ts";
import { settingsCall } from "../settings-calls.ts";
import { unwrap } from "./shared.ts";

/**
 * Ändert die Einstellungen eines Repos im Namen der angemeldeten Person: PATCH /repos/{owner}/{repo} (Allgemeines,
 * Bereiche, Pull Requests, Archiv, Name) und die Übertragung. Forgejo prüft die Rechte (reqAdmin, reqOwner in
 * routers/api/v1/api.go); Ablehnungen kommen als Grund zurück (settingsFailure).
 */

const name = z.string().min(1).max(100);
export const repoSchema = z.object({ owner: name, repo: name });

/** Namen von Repos und Personen wie Forgejo sie erlaubt (AlphaDashDot in EditRepoOption, modules/structs/repo.go) */
export const SLUG = /^[A-Za-z0-9_.-]+$/;
export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(SLUG)
  .refine((value) => value !== "." && value !== "..");

/** Leer oder eine Adresse mit http(s); Forgejo begrenzt die Website auf 1024 Zeichen */
const website = z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(1024)]);

/** Alle Felder optional: Die Formulare schicken nur, was sich geändert hat (changedOptions in src/lib/repo-settings.ts) */
export const repoOptionsSchema = z
  .object({
    description: z.string().max(2048),
    website,
    private: z.boolean(),
    template: z.boolean(),
    defaultBranch: z.string().min(1).max(255),
    allowMerge: z.boolean(),
    allowRebase: z.boolean(),
    allowRebaseMerge: z.boolean(),
    allowSquash: z.boolean(),
    allowFastForwardOnly: z.boolean(),
    allowRebaseUpdate: z.boolean(),
    defaultMergeStyle: z.enum(MERGE_STYLES),
    defaultUpdateStyle: z.enum(UPDATE_STYLES),
    defaultDeleteBranchAfterMerge: z.boolean(),
    defaultAllowMaintainerEdit: z.boolean(),
    ignoreWhitespaceConflicts: z.boolean(),
    hasIssues: z.boolean(),
    hasPulls: z.boolean(),
    hasWiki: z.boolean(),
    hasReleases: z.boolean(),
    hasProjects: z.boolean(),
    hasPackages: z.boolean(),
    hasActions: z.boolean(),
  })
  .partial();

async function requireSession() {
  if (!(await currentSession())) unwrap({ ok: false, error: "forbidden" });
}

export const editRepo = createServerFn({ method: "POST" })
  .validator(repoSchema.extend({ options: repoOptionsSchema }))
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    return settingsCall(() =>
      forgejo().PATCH("/repos/{owner}/{repo}", {
        params: { path: { owner: data.owner, repo: data.repo } },
        body: toEditRepoOption(data.options),
      }),
    );
  });

/** Archivieren und wieder freigeben; ein Mirror lässt sich nicht archivieren (updateRepoArchivedState) */
export const setArchived = createServerFn({ method: "POST" })
  .validator(repoSchema.extend({ archived: z.boolean() }))
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    return settingsCall(() =>
      forgejo().PATCH("/repos/{owner}/{repo}", {
        params: { path: { owner: data.owner, repo: data.repo } },
        body: { archived: data.archived },
      }),
    );
  });

/** Umbenennen; Forgejo leitet die alte Adresse danach weiter (LookupRepoRedirect), Verzweigt geht zur neuen */
export const renameRepo = createServerFn({ method: "POST" })
  .validator(repoSchema.extend({ name: slugSchema }))
  .handler(async ({ data }): Promise<SettingsResult<{ name: string }>> => {
    await requireSession();
    return settingsCall(
      () =>
        forgejo().PATCH("/repos/{owner}/{repo}", {
          params: { path: { owner: data.owner, repo: data.repo } },
          body: { name: data.name },
        }),
      (_response, body) => ({ name: (body as { name?: string } | undefined)?.name ?? data.name }),
    );
  });

/**
 * Überträgt das Repo; zur Bestätigung muss der Name des Repos eingegeben sein. Forgejo überträgt sofort (202), wenn
 * die Person Administrator ist, an sich selbst überträgt oder in der Ziel-Organisation Repos anlegen darf; sonst
 * wartet die Übertragung auf die Zustimmung des Ziels (201, StartRepositoryTransfer in services/repository/transfer.go).
 */
export const transferRepo = createServerFn({ method: "POST" })
  .validator(
    repoSchema
      .extend({ newOwner: slugSchema, confirm: z.string().max(100) })
      .refine((value) => value.confirm === value.repo, { path: ["confirm"] }),
  )
  .handler(async ({ data }): Promise<SettingsResult<{ done: boolean; owner: string }>> => {
    await requireSession();
    return settingsCall(
      () =>
        forgejo().POST("/repos/{owner}/{repo}/transfer", {
          params: { path: { owner: data.owner, repo: data.repo } },
          body: { new_owner: data.newOwner },
        }),
      (response) => ({ done: response.status === 202, owner: data.newOwner }),
    );
  });

/**
 * Eine ausstehende Übertragung annehmen oder ablehnen; das darf nur das Ziel (CanUserAcceptTransfer in
 * models/repo_transfer.go), und nur, wenn es das Repo sehen kann (RepoAccess vor acceptOrRejectRepoTransfer)
 */
export const answerTransfer = createServerFn({ method: "POST" })
  .validator(repoSchema.extend({ accept: z.boolean() }))
  .handler(async ({ data }): Promise<SettingsResult> => {
    await requireSession();
    const path = { owner: data.owner, repo: data.repo };
    return settingsCall(() =>
      data.accept
        ? forgejo().POST("/repos/{owner}/{repo}/transfer/accept", { params: { path } })
        : forgejo().POST("/repos/{owner}/{repo}/transfer/reject", { params: { path } }),
    );
  });

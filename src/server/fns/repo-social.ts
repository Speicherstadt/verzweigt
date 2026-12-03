import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { currentSession } from "../auth/session.ts";
import { call, callNoContent, forgejo } from "../forgejo/client.ts";
import { unwrap } from "./shared.ts";

/** Stern und Beobachten der angemeldeten Person an einem Repo */

const name = z.string().min(1).max(100);
const repoSchema = z.object({ owner: name, repo: name });

export type RepoSocial = { starred: boolean; watching: boolean };

/** Anonym beides false; Forgejo antwortet mit 404, wenn kein Stern bzw. kein Abo besteht */
export const getRepoSocial = createServerFn({ method: "GET" })
  .validator(repoSchema)
  .handler(async ({ data }): Promise<RepoSocial> => {
    if (!(await currentSession())) return { starred: false, watching: false };
    const path = { owner: data.owner, repo: data.repo };
    const [starred, watching] = await Promise.all([
      callNoContent(() => forgejo().GET("/user/starred/{owner}/{repo}", { params: { path } })),
      call(() => forgejo().GET("/repos/{owner}/{repo}/subscription", { params: { path } })),
    ]);
    return { starred: starred.ok, watching: watching.ok && (watching.data.subscribed ?? false) };
  });

export const setStar = createServerFn({ method: "POST" })
  .validator(repoSchema.extend({ on: z.boolean() }))
  .handler(async ({ data }): Promise<void> => {
    if (!(await currentSession())) unwrap({ ok: false, error: "forbidden" });
    const path = { owner: data.owner, repo: data.repo };
    unwrap(
      await callNoContent(() =>
        data.on
          ? forgejo().PUT("/user/starred/{owner}/{repo}", { params: { path } })
          : forgejo().DELETE("/user/starred/{owner}/{repo}", { params: { path } }),
      ),
    );
  });

export const setWatch = createServerFn({ method: "POST" })
  .validator(repoSchema.extend({ on: z.boolean() }))
  .handler(async ({ data }): Promise<void> => {
    if (!(await currentSession())) unwrap({ ok: false, error: "forbidden" });
    const path = { owner: data.owner, repo: data.repo };
    unwrap(
      await callNoContent(() =>
        data.on
          ? forgejo().PUT("/repos/{owner}/{repo}/subscription", { params: { path } })
          : forgejo().DELETE("/repos/{owner}/{repo}/subscription", { params: { path } }),
      ),
    );
  });

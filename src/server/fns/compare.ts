import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { type CompareInfo, type CreatePullFailure, createPullFailure } from "../../lib/compare.ts";
import { currentSession } from "../auth/session.ts";
import { loadCompare } from "../compare.ts";
import { forgejo } from "../forgejo/client.ts";
import { messageOf } from "../merge.ts";
import { unwrap } from "./shared.ts";

/** Vergleich zweier Branches und „Pull Request anlegen“ (Phase 7, Punkt 2) */

const name = z.string().min(1).max(100);
/** Ein Branch, Tag oder Commit; Git erlaubt „..“ in keinem Ref-Namen (git check-ref-format) */
const ref = z
  .string()
  .min(1)
  .max(255)
  .refine((value) => !value.includes(".."));

export const getCompare = createServerFn({ method: "GET" })
  .validator(z.object({ owner: name, repo: name, base: ref, head: ref }))
  .handler(({ data }): Promise<CompareInfo | null> => loadCompare(data.owner, data.repo, data.base, data.head));

export type CreatePullResult = { ok: true; number: number } | ({ ok: false } & CreatePullFailure);

/**
 * Legt einen Pull Request im Namen der angemeldeten Person an (POST …/pulls, CreatePullRequest in
 * routers/api/v1/repo/pull.go). Abgelehnte Anfragen kommen als Grund zurück, etwa ein schon offener Pull Request
 * für denselben Kopf.
 */
export const createPull = createServerFn({ method: "POST" })
  .validator(
    z.object({
      owner: name,
      repo: name,
      base: ref,
      head: ref,
      title: z.string().trim().min(1).max(255),
      body: z.string().max(65_535),
    }),
  )
  .handler(async ({ data }): Promise<CreatePullResult> => {
    if (!(await currentSession())) unwrap({ ok: false, error: "forbidden" });
    try {
      const {
        data: pull,
        error,
        response,
      } = await forgejo().POST("/repos/{owner}/{repo}/pulls", {
        params: { path: { owner: data.owner, repo: data.repo } },
        body: { base: data.base, head: data.head, title: data.title, body: data.body },
      });
      if (response.ok && pull) return { ok: true, number: pull.number ?? 0 };
      if (response.status >= 500) console.error(`Forgejo ${response.status} beim Anlegen eines Pull Requests`);
      const text = typeof error === "string" ? error : JSON.stringify(error ?? "");
      return { ok: false, ...createPullFailure(response.status, messageOf(text)) };
    } catch (error) {
      console.error("Forgejo unreachable:", error instanceof Error ? error.message : error);
      return unwrap<never>({ ok: false, error: "unavailable" });
    }
  });

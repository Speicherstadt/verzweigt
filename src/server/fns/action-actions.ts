import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { type ActionResult, postAction } from "../action-calls.ts";
import { currentSession } from "../auth/session.ts";
import { forgejo } from "../forgejo/client.ts";
import { unwrap } from "./shared.ts";

/**
 * Neu starten und Abbrechen im Namen der angemeldeten Person. Forgejo prüft das Schreibrecht auf Actions
 * (reqRepoWriter(unit.TypeActions) in routers/api/v1/api.go); abgelehnte Aufrufe kommen als Grund zurück.
 */

const name = z.string().min(1).max(100);
const repoSchema = z.object({ owner: name, repo: name });
const runSchema = repoSchema.extend({ runId: z.number().int().min(1) });
const jobSchema = repoSchema.extend({ jobId: z.number().int().min(1) });

async function requireSession() {
  if (!(await currentSession())) unwrap({ ok: false, error: "forbidden" });
}

/** Startet alle Jobs eines fertigen Laufs neu (RerunActionRun); ein laufender ergibt 400 */
export const rerunRun = createServerFn({ method: "POST" })
  .validator(runSchema)
  .handler(async ({ data }): Promise<ActionResult> => {
    await requireSession();
    return postAction(() =>
      forgejo().POST("/repos/{owner}/{repo}/actions/runs/{run_id}/rerun", {
        params: { path: { owner: data.owner, repo: data.repo, run_id: data.runId } },
        parseAs: "text",
      }),
    );
  });

/** Startet einen fertigen Job und die Jobs, die von ihm abhängen, neu (RerunActionJob) */
export const rerunJob = createServerFn({ method: "POST" })
  .validator(jobSchema)
  .handler(async ({ data }): Promise<ActionResult> => {
    await requireSession();
    return postAction(() =>
      forgejo().POST("/repos/{owner}/{repo}/actions/jobs/{job_id}/rerun", {
        params: { path: { owner: data.owner, repo: data.repo, job_id: data.jobId } },
        parseAs: "text",
      }),
    );
  });

/** Bricht wartende und laufende Jobs ab; ein fertiger Lauf bleibt, wie er ist, auch dann 204 (CancelActionRun) */
export const cancelRun = createServerFn({ method: "POST" })
  .validator(runSchema)
  .handler(async ({ data }): Promise<ActionResult> => {
    await requireSession();
    return postAction(() =>
      forgejo().POST("/repos/{owner}/{repo}/actions/runs/{run_id}/cancel", {
        params: { path: { owner: data.owner, repo: data.repo, run_id: data.runId } },
        parseAs: "text",
      }),
    );
  });

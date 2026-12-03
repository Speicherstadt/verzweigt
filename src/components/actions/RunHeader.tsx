import { Link } from "@tanstack/react-router";
import { CircleSlash, RotateCcw, Timer } from "lucide-react";
import { type ActionRunPage, isDone } from "~/lib/action-types.ts";
import { formatDuration, shortSha } from "~/lib/format.ts";
import { m } from "~/paraglide/messages.js";
import { cancelRun, rerunRun } from "~/server/fns/action-actions.ts";
import { RelativeTime } from "../RelativeTime.tsx";
import { Button } from "../ui/button.tsx";
import { RunStatusIcon, statusLabel } from "./ActionBits.tsx";
import { RunRef } from "./RunList.tsx";
import { useRunAction } from "./use-run-action.ts";

/** Neu starten (fertig) oder Abbrechen (wartet, läuft); nur mit Schreibrecht, Forgejo prüft es noch einmal */
function RunButtons({ owner, repo, page }: { owner: string; repo: string; page: ActionRunPage }) {
  const { run } = page;
  const key = { owner, repo, number: run.number };
  const rerun = useRunAction(key, () => rerunRun({ data: { owner, repo, runId: run.id } }));
  const cancel = useRunAction(key, () => cancelRun({ data: { owner, repo, runId: run.id } }));
  if (!page.canWrite) return null;
  const error = rerun.error ?? cancel.error;
  return (
    <div className="flex flex-col items-end gap-2">
      {isDone(run.status) ? (
        <Button
          variant="outline"
          size="sm"
          disabled={rerun.mutation.isPending}
          onClick={() => {
            cancel.mutation.reset();
            rerun.mutation.mutate(undefined);
          }}
        >
          <RotateCcw aria-hidden="true" />
          {m.actions_rerun()}
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={cancel.mutation.isPending}
          onClick={() => {
            rerun.mutation.reset();
            cancel.mutation.mutate(undefined);
          }}
        >
          <CircleSlash aria-hidden="true" />
          {m.actions_cancel()}
        </Button>
      )}
      {error ? (
        <p role="alert" className="max-w-sm text-right text-deleted-foreground">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Titel, Zustand und Herkunft eines Laufs: Workflow, Ereignis, Ref, Commit, Auslöser, Zeit und Dauer */
export function RunHeader({ owner, repo, page }: { owner: string; repo: string; page: ActionRunPage }) {
  const { run } = page;
  return (
    <header className="flex flex-wrap items-start gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-lg font-semibold tracking-tight">
          <RunStatusIcon status={run.status} />
          <span className="min-w-0 break-words">{run.title || run.workflow}</span>
          <span className="font-normal text-muted-foreground">#{run.number}</span>
        </h2>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
          <span className="text-foreground">{statusLabel(run.status)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-subtle-foreground">{run.workflow}</span>
          <span>{run.event}</span>
          {run.actor ? <span>{m.actions_by({ login: run.actor.login })}</span> : null}
          <RunRef run={run} />
          {run.sha ? (
            <Link
              to="/$owner/$repo/commit/$sha"
              params={{ owner, repo, sha: run.sha }}
              className="font-code text-xs hover:text-foreground hover:underline"
            >
              {shortSha(run.sha)}
            </Link>
          ) : null}
          <span aria-hidden="true">·</span>
          <RelativeTime iso={run.createdAt} />
          {run.durationMs > 0 ? (
            <span className="flex items-center gap-1" title={m.actions_duration()}>
              <Timer aria-hidden="true" className="size-3.5" />
              {formatDuration(run.durationMs)}
            </span>
          ) : null}
        </p>
      </div>
      <RunButtons owner={owner} repo={repo} page={page} />
    </header>
  );
}

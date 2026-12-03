import { Link } from "@tanstack/react-router";
import { GitBranch, Timer } from "lucide-react";
import type { ActionRun } from "~/lib/action-types.ts";
import { formatDuration, shortSha } from "~/lib/format.ts";
import { m } from "~/paraglide/messages.js";
import { RelativeTime } from "../RelativeTime.tsx";
import { RunStatusIcon } from "./ActionBits.tsx";

/** Branch, Tag oder Pull Request eines Laufs; ein gelöschter Ref durchgestrichen */
export function RunRef({ run }: { run: ActionRun }) {
  if (!run.ref) return null;
  return (
    <span
      className="inline-flex max-w-56 items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 font-code text-xs"
      title={run.refDeleted ? m.actions_ref_deleted() : run.ref}
    >
      <GitBranch aria-hidden="true" className="size-3 shrink-0" />
      <span className={run.refDeleted ? "truncate line-through" : "truncate"}>{run.ref}</span>
    </span>
  );
}

function RunRow({ owner, repo, run }: { owner: string; repo: string; run: ActionRun }) {
  return (
    <li className="flex gap-3 border-b border-border-subtle px-4 py-3 last:border-0">
      <RunStatusIcon status={run.status} className="mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          to="/$owner/$repo/actions/runs/$run"
          params={{ owner, repo, run: String(run.number) }}
          className="truncate font-medium hover:underline"
        >
          {run.title || run.workflow}
        </Link>
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-subtle-foreground">{run.workflow}</span>
          <span>#{run.number}</span>
          <span aria-hidden="true">·</span>
          <span>{run.event}</span>
          {run.actor ? <span>{m.actions_by({ login: run.actor.login })}</span> : null}
          {run.sha ? (
            <>
              <span aria-hidden="true">·</span>
              <Link
                to="/$owner/$repo/commit/$sha"
                params={{ owner, repo, sha: run.sha }}
                className="font-code hover:text-foreground hover:underline"
              >
                {shortSha(run.sha)}
              </Link>
            </>
          ) : null}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
        <RunRef run={run} />
        <span className="flex items-center gap-2">
          <RelativeTime iso={run.createdAt} />
          {run.durationMs > 0 ? (
            <span className="flex items-center gap-1" title={m.actions_duration()}>
              <Timer aria-hidden="true" className="size-3.5" />
              {formatDuration(run.durationMs)}
            </span>
          ) : null}
        </span>
      </div>
    </li>
  );
}

/** Läufe eines Repos, neueste zuerst */
export function RunList({ owner, repo, runs }: { owner: string; repo: string; runs: ActionRun[] }) {
  return (
    <ul aria-label={m.actions_runs_label()}>
      {runs.map((run) => (
        <RunRow key={run.id} owner={owner} repo={repo} run={run} />
      ))}
    </ul>
  );
}

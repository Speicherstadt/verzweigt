import { Link } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { type ActionJob, type ActionRunPage, type ActionStep, isDone } from "~/lib/action-types.ts";
import { cn } from "~/lib/cn.ts";
import { elapsedMs, formatDuration } from "~/lib/format.ts";
import { m } from "~/paraglide/messages.js";
import { rerunJob } from "~/server/fns/action-actions.ts";
import { Button } from "../ui/button.tsx";
import { RunStatusIcon, statusLabel } from "./ActionBits.tsx";
import { JobLog } from "./JobLog.tsx";
import { RunArtifacts } from "./RunArtifacts.tsx";
import { useRunAction } from "./use-run-action.ts";

/** Dauer eines Jobs oder Schritts, wenn er noch läuft bis jetzt (Server und Browser haben ein anderes „jetzt“) */
function Duration({ item }: { item: Pick<ActionStep, "startedAt" | "stoppedAt"> }) {
  if (!item.startedAt) return null;
  return (
    <span className="shrink-0 text-xs text-muted-foreground tabular-nums" suppressHydrationWarning>
      {formatDuration(elapsedMs(item.startedAt, item.stoppedAt, new Date()))}
    </span>
  );
}

function JobNav({
  owner,
  repo,
  page,
  selected,
}: {
  owner: string;
  repo: string;
  page: ActionRunPage;
  selected: number;
}) {
  return (
    <nav aria-label={m.actions_jobs()} className="overflow-hidden rounded-xl border border-border bg-surface">
      <h3 className="border-b border-border px-4 py-2.5 font-medium">{m.actions_jobs()}</h3>
      <ul className="flex flex-col p-1.5">
        {page.jobs.map((job, index) => (
          <li key={job.id}>
            <Link
              to="/$owner/$repo/actions/runs/$run"
              params={{ owner, repo, run: String(page.run.number) }}
              search={{ job: index }}
              replace
              aria-current={index === selected ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-2.5 py-2",
                index === selected ? "bg-muted font-medium" : "hover:bg-muted",
              )}
            >
              <RunStatusIcon status={job.status} />
              <span className="min-w-0 flex-1 truncate">{job.name}</span>
              <Duration item={job} />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Steps({ job }: { job: ActionJob }) {
  if (job.steps.length === 0) return <p className="px-4 py-3 text-muted-foreground">{m.actions_steps_waiting()}</p>;
  return (
    <ol aria-label={m.actions_steps()} className="flex flex-col py-1.5">
      {job.steps.map((step) => (
        <li key={step.number} className="flex items-center gap-2 px-4 py-1.5">
          <RunStatusIcon status={step.status} />
          <span className="min-w-0 flex-1 truncate">{step.name}</span>
          <Duration item={step} />
        </li>
      ))}
    </ol>
  );
}

function JobDetail({
  owner,
  repo,
  page,
  job,
  index,
}: {
  owner: string;
  repo: string;
  page: ActionRunPage;
  job: ActionJob;
  index: number;
}) {
  const rerun = useRunAction({ owner, repo, number: page.run.number }, () =>
    rerunJob({ data: { owner, repo, jobId: job.id } }),
  );
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2.5">
          <h3 className="flex min-w-0 items-center gap-2 font-medium">
            <RunStatusIcon status={job.status} />
            <span className="truncate">{job.name}</span>
          </h3>
          <span className="text-muted-foreground">{statusLabel(job.status)}</span>
          {job.attempt > 1 ? (
            <span className="text-muted-foreground">{m.actions_attempt({ attempt: String(job.attempt) })}</span>
          ) : null}
          {job.needs.length > 0 ? (
            <span className="text-muted-foreground">{m.actions_needs({ jobs: job.needs.join(", ") })}</span>
          ) : null}
          <span className="ml-auto flex items-center gap-3">
            <Duration item={job} />
            {page.canWrite && isDone(job.status) ? (
              <Button
                variant="outline"
                size="sm"
                disabled={rerun.mutation.isPending}
                onClick={() => rerun.mutation.mutate(undefined)}
              >
                <RotateCcw aria-hidden="true" />
                {m.actions_rerun_job()}
              </Button>
            ) : null}
          </span>
        </div>
        {rerun.error ? (
          <p role="alert" className="border-b border-border px-4 py-2.5 text-deleted-foreground">
            {rerun.error}
          </p>
        ) : null}
        <Steps job={job} />
      </section>
      <JobLog owner={owner} repo={repo} number={page.run.number} job={job} jobIndex={index} />
    </div>
  );
}

/**
 * Jobs und Artefakte eines Laufs links, der gewählte Job mit Schritten und Log rechts; auf schmalen Bildschirmen
 * untereinander
 */
export function RunJobs({
  owner,
  repo,
  page,
  selected,
}: {
  owner: string;
  repo: string;
  page: ActionRunPage;
  selected: number;
}) {
  const job = page.jobs[selected];
  if (!job) return <p className="text-muted-foreground">{m.actions_jobs_empty()}</p>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-5 lg:self-start">
        <JobNav owner={owner} repo={repo} page={page} selected={selected} />
        <RunArtifacts owner={owner} repo={repo} page={page} />
      </div>
      <JobDetail key={job.id} owner={owner} repo={repo} page={page} job={job} index={selected} />
    </div>
  );
}

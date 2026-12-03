import { useQuery } from "@tanstack/react-query";
import { ScrollText } from "lucide-react";
import { type ActionJob, isDone, type LogLine, type LogSegment } from "~/lib/action-types.ts";
import { cn } from "~/lib/cn.ts";
import { m } from "~/paraglide/messages.js";
import { jobLogQuery } from "~/queries/index.ts";
import { OpenInForgejo } from "../OpenInForgejo.tsx";
import { VirtualList } from "../VirtualList.tsx";

/** ANSI-Farben als Tokens der Themes (src/server/action-log.ts) */
const TONE: Record<NonNullable<LogSegment["tone"]>, string> = {
  added: "text-added-foreground",
  deleted: "text-deleted-foreground",
  warning: "text-warning-foreground",
  muted: "text-muted-foreground",
};

/** Ab so vielen Zeilen zeichnet die Liste nur die sichtbaren */
const VIRTUALIZE_LOG_FROM = 1000;

/** Eine Zeile als Text; React setzt ihn als Textknoten, nichts aus dem Log wird als HTML gelesen */
function Line({ line, index }: { line: LogLine; index: number }) {
  return (
    <div className="flex gap-3 px-3 hover:bg-muted">
      <span aria-hidden="true" className="w-12 shrink-0 text-right text-muted-foreground select-none">
        {index + 1}
      </span>
      <span className="min-w-0 flex-1 break-all whitespace-pre-wrap">
        {line.segments.map((segment, position) => (
          <span
            // Die Stücke einer Zeile ändern sich nicht; die Stelle ist ein stabiler Schlüssel
            key={position}
            className={cn(segment.tone && TONE[segment.tone], segment.bold && "font-semibold")}
          >
            {segment.text}
          </span>
        ))}
      </span>
    </div>
  );
}

function Notice({ children }: { children: string }) {
  return <p className="px-4 py-3 text-muted-foreground">{children}</p>;
}

/**
 * Das Log eines Jobs, im Browser nachgeladen (es kann groß sein und gehört nicht ins HTML der Seite). Solange der Job
 * läuft, lädt es nach. Gezeigt wird das Ende (LOG_TAIL_BYTES); das ganze Log hat Forgejo.
 */
export function JobLog({
  owner,
  repo,
  number,
  job,
  jobIndex,
}: {
  owner: string;
  repo: string;
  number: number;
  job: ActionJob;
  jobIndex: number;
}) {
  const { data, isPending, isError } = useQuery(jobLogQuery({ owner, repo, jobId: job.id, live: !isDone(job.status) }));
  return (
    <section
      aria-label={m.actions_log_label({ job: job.name })}
      className="overflow-hidden rounded-xl border border-border bg-surface"
    >
      <h4 className="flex items-center gap-2 border-b border-border px-4 py-2.5 font-medium">
        <ScrollText aria-hidden="true" className="size-4 text-muted-foreground" />
        {m.actions_log_label({ job: job.name })}
      </h4>
      {isPending ? (
        <Notice>{m.actions_log_loading()}</Notice>
      ) : isError ? (
        <Notice>{m.actions_log_error()}</Notice>
      ) : data.state === "none" ? (
        <Notice>{m.actions_log_none()}</Notice>
      ) : data.lines.length === 0 ? (
        <Notice>{m.actions_log_empty()}</Notice>
      ) : (
        <>
          {data.truncated ? (
            <div className="flex flex-wrap items-center gap-3 border-b border-border bg-warning px-4 py-2.5 text-warning-foreground">
              <p className="flex-1">{m.actions_log_truncated()}</p>
              <OpenInForgejo
                page={{ kind: "action-run", owner, repo, number, job: jobIndex }}
                label={m.full_log_in_forgejo()}
              />
            </div>
          ) : null}
          <VirtualList
            as="div"
            items={data.lines}
            threshold={VIRTUALIZE_LOG_FROM}
            estimateSize={20}
            getKey={(_, index) => String(index)}
            render={(line, index) => <Line line={line} index={index} />}
            className="py-2 font-code text-xs leading-5"
          />
        </>
      )}
    </section>
  );
}

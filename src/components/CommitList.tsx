import { Link } from "@tanstack/react-router";
import { GitCommitHorizontal } from "lucide-react";
import { cn } from "~/lib/cn.ts";
import { commitTitle, dayKey, formatDate, shortSha } from "~/lib/format.ts";
import type { CommitSummary } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { Avatar } from "./Avatar.tsx";
import { EmptyState } from "./EmptyState.tsx";
import { RelativeTime } from "./RelativeTime.tsx";
import { VirtualList } from "./VirtualList.tsx";

type Row = { kind: "day"; day: string; iso: string } | { kind: "commit"; commit: CommitSummary };

/** Commits und Überschriften je Tag als eine flache Liste, damit sie sich virtualisieren lässt */
export function groupByDay(commits: CommitSummary[]): Row[] {
  const rows: Row[] = [];
  let last = "";
  for (const commit of commits) {
    const day = dayKey(commit.date);
    if (day !== last) {
      rows.push({ kind: "day", day, iso: commit.date });
      last = day;
    }
    rows.push({ kind: "commit", commit });
  }
  return rows;
}

/** Ab so vielen Zeilen virtualisiert die Commit-Liste (eine Seite hat bis zu 50 Commits plus Tage) */
const VIRTUALIZE_COMMITS_FROM = 40;

export function CommitList({ owner, repo, commits }: { owner: string; repo: string; commits: CommitSummary[] }) {
  const locale = getLocale();
  if (commits.length === 0)
    return <EmptyState icon={<GitCommitHorizontal aria-hidden="true" />} title={m.commits_empty()} />;
  const rows = groupByDay(commits);
  // Jede Zeile steht einzeln in der (virtualisierten) Liste; Rahmen und Rundung je Tag kommen daher aus den Nachbarn
  const edges = (index: number) => ({
    first: rows[index - 1]?.kind !== "commit",
    last: rows[index + 1]?.kind !== "commit",
  });
  return (
    <VirtualList
      items={rows}
      threshold={VIRTUALIZE_COMMITS_FROM}
      estimateSize={56}
      getKey={(row) => (row.kind === "day" ? `d:${row.day}` : row.commit.sha)}
      render={(row, index) =>
        row.kind === "day" ? (
          <h2 className="flex items-center gap-2 px-4 pt-5 pb-2 text-[13px] font-medium text-muted-foreground">
            <GitCommitHorizontal aria-hidden="true" className="size-4" />
            {m.commits_on({ date: formatDate(row.iso, locale) })}
          </h2>
        ) : (
          <CommitRow owner={owner} repo={repo} commit={row.commit} {...edges(index)} />
        )
      }
      as="div"
    />
  );
}

function CommitRow({
  owner,
  repo,
  commit,
  first,
  last,
}: {
  owner: string;
  repo: string;
  commit: CommitSummary;
  first: boolean;
  last: boolean;
}) {
  const params = { owner, repo, sha: commit.sha };
  return (
    <div
      className={cn(
        "mx-4 flex items-center gap-3 border-x border-b border-border bg-surface px-4 py-2.5",
        first && "rounded-t-lg border-t",
        last && "rounded-b-lg",
      )}
    >
      <Avatar src={commit.authorAvatar} name={commit.authorName} size={28} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Link to="/$owner/$repo/commit/$sha" params={params} className="truncate font-medium hover:underline">
          {commitTitle(commit.message)}
        </Link>
        <span className="truncate text-[13px] text-muted-foreground">
          {commit.authorLogin || commit.authorName} · <RelativeTime iso={commit.date} />
        </span>
      </div>
      <Link
        to="/$owner/$repo/commit/$sha"
        params={params}
        className="rounded-md border border-border px-2 py-0.5 font-mono text-xs text-muted-foreground hover:text-foreground"
      >
        {shortSha(commit.sha)}
      </Link>
    </div>
  );
}

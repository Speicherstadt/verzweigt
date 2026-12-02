import { Link } from "@tanstack/react-router";
import { History } from "lucide-react";
import { commitTitle, shortSha } from "~/lib/format.ts";
import type { CommitSummary } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { Avatar } from "./Avatar.tsx";
import { RelativeTime } from "./RelativeTime.tsx";

/** Letzter Commit über der Dateiliste: Autor, Titel, SHA, Zeit, Link zum Verlauf */
export function CommitBar({
  owner,
  repo,
  commit,
  historySplat,
}: {
  owner: string;
  repo: string;
  commit: CommitSummary;
  historySplat: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-border bg-muted/50 px-4 py-2.5">
      <Avatar src={commit.authorAvatar} name={commit.authorName} size={22} />
      <span className="shrink-0 font-medium">{commit.authorLogin || commit.authorName}</span>
      <Link
        to="/$owner/$repo/commit/$sha"
        params={{ owner, repo, sha: commit.sha }}
        className="min-w-0 flex-1 truncate text-muted-foreground hover:text-foreground hover:underline"
      >
        {commitTitle(commit.message)}
      </Link>
      <Link
        to="/$owner/$repo/commit/$sha"
        params={{ owner, repo, sha: commit.sha }}
        className="hidden font-mono text-xs text-muted-foreground hover:underline sm:inline"
      >
        {shortSha(commit.sha)}
      </Link>
      <span className="hidden text-[13px] text-muted-foreground sm:inline">
        <RelativeTime iso={commit.date} />
      </span>
      <Link
        to="/$owner/$repo/commits/$"
        params={{ owner, repo, _splat: historySplat }}
        className="flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <History aria-hidden="true" className="size-3.5" />
        {m.history()}
      </Link>
    </div>
  );
}

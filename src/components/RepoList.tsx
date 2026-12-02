import { Link } from "@tanstack/react-router";
import { Archive, BookMarked, GitFork, Lock, Star } from "lucide-react";
import { formatCount } from "~/lib/format.ts";
import type { RepoSummary } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { Avatar } from "./Avatar.tsx";
import { EmptyState } from "./EmptyState.tsx";
import { RelativeTime } from "./RelativeTime.tsx";
import { Badge } from "./ui/badge.tsx";

/** Liste von Repos wie in der Vorlage: Kürzel, Name, Beschreibung, Kennzeichen, Sterne, zuletzt geändert */
export function RepoList({ repos, showOwner = true }: { repos: RepoSummary[]; showOwner?: boolean }) {
  if (repos.length === 0) return <EmptyState icon={<BookMarked aria-hidden="true" />} title={m.repos_empty()} />;
  const locale = getLocale();
  return (
    <ul>
      {repos.map((repo) => (
        <li key={`${repo.owner}/${repo.name}`} className="border-b border-border-subtle last:border-0">
          <Link
            to="/$owner/$repo"
            params={{ owner: repo.owner, repo: repo.name }}
            className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 px-4 py-3 hover:bg-muted/60 sm:flex-nowrap"
          >
            <Avatar name={repo.name} size={32} square />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate">
                {showOwner ? <span className="text-muted-foreground">{repo.owner}/</span> : null}
                <span className="font-semibold">{repo.name}</span>
              </span>
              {repo.description ? <span className="truncate text-muted-foreground">{repo.description}</span> : null}
            </span>
            {/* Auf dem Telefon unter dem Namen, damit privat, Mirror und Fork erkennbar bleiben */}
            <span className="order-last flex basis-full items-center gap-1.5 pl-[46px] empty:hidden sm:order-none sm:basis-auto sm:pl-0">
              {repo.private ? (
                <Badge>
                  <Lock aria-hidden="true" className="size-3" />
                  {m.repo_private()}
                </Badge>
              ) : null}
              {repo.mirror ? <Badge>{m.repo_mirror()}</Badge> : null}
              {repo.fork ? (
                <Badge>
                  <GitFork aria-hidden="true" className="size-3" />
                  {m.repo_fork()}
                </Badge>
              ) : null}
              {repo.archived ? (
                <Badge variant="warning">
                  <Archive aria-hidden="true" className="size-3" />
                  {m.repo_archived()}
                </Badge>
              ) : null}
            </span>
            {repo.stars > 0 ? (
              <span className="hidden items-center gap-1 text-[13px] text-muted-foreground sm:flex">
                <Star aria-hidden="true" className="size-3.5" />
                <span className="sr-only">{m.repo_stars()}</span>
                {formatCount(repo.stars, locale)}
              </span>
            ) : null}
            <span className="w-28 shrink-0 whitespace-nowrap text-right text-[13px] text-muted-foreground">
              <RelativeTime iso={repo.updatedAt} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

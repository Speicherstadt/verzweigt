import { Link, useMatchRoute } from "@tanstack/react-router";
import { Archive, BookMarked, GitCommitHorizontal, GitFork, Globe, Lock, Star, Tag } from "lucide-react";
import { cn } from "~/lib/cn.ts";
import { formatCount } from "~/lib/format.ts";
import type { Repo } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { CloneButton } from "./CloneButton.tsx";
import { OpenInForgejo } from "./OpenInForgejo.tsx";
import { Badge } from "./ui/badge.tsx";

/** Kopf eines Repos wie in der Vorlage: Pfad, Kennzeichen, Kennzahlen, Klonen, Tabs */
export function RepoHeader({ repo }: { repo: Repo }) {
  const locale = getLocale();
  const params = { owner: repo.owner, repo: repo.name };
  return (
    <header className="flex flex-col gap-4 border-b border-border px-6 pt-6 md:px-9">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex min-w-0 items-center gap-1.5 text-xl tracking-tight">
          <BookMarked aria-hidden="true" className="size-5 text-muted-foreground" />
          <Link to="/$owner" params={{ owner: repo.owner }} className="text-muted-foreground hover:underline">
            {repo.owner}
          </Link>
          <span className="text-muted-foreground" aria-hidden="true">
            /
          </span>
          <Link to="/$owner/$repo" params={params} className="truncate font-semibold hover:underline">
            {repo.name}
          </Link>
        </h1>
        <RepoBadges repo={repo} />
        <div className="ml-auto flex items-center gap-2">
          {repo.stars > 0 ? (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Star aria-hidden="true" className="size-4" />
              <span className="sr-only">{m.repo_stars()}</span>
              {formatCount(repo.stars, locale)}
            </span>
          ) : null}
          <OpenInForgejo page={{ kind: "repo", ...params }} />
          {repo.empty ? null : <CloneButton https={repo.cloneUrl} ssh={repo.sshUrl} />}
        </div>
      </div>
      {repo.mirror && repo.originalUrl ? (
        <p className="-mt-2 text-muted-foreground">
          {m.repo_mirror_of()}{" "}
          <a
            href={repo.originalUrl}
            rel="noopener noreferrer nofollow"
            className="text-foreground underline-offset-2 hover:underline"
          >
            {repo.originalUrl.replace(/^https?:\/\//, "")}
          </a>
        </p>
      ) : null}
      {repo.parent ? (
        <p className="-mt-2 text-muted-foreground">
          {m.repo_fork_of()}{" "}
          <Link
            to="/$owner/$repo"
            params={{ owner: repo.parent.split("/")[0] ?? "", repo: repo.parent.split("/")[1] ?? "" }}
            className="text-foreground underline-offset-2 hover:underline"
          >
            {repo.parent}
          </Link>
        </p>
      ) : null}
      <RepoTabs repo={repo} />
    </header>
  );
}

function RepoBadges({ repo }: { repo: Repo }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {repo.private ? (
        <Badge>
          <Lock aria-hidden="true" className="size-3" />
          {m.repo_private()}
        </Badge>
      ) : (
        <Badge>
          <Globe aria-hidden="true" className="size-3" />
          {m.repo_public()}
        </Badge>
      )}
      {repo.mirror ? <Badge variant="accent">{m.repo_mirror()}</Badge> : null}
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
  );
}

const TAB = "flex items-center gap-2 border-b-2 px-1 pb-2.5 text-[13.5px] transition-colors";

function RepoTabs({ repo }: { repo: Repo }) {
  const matchRoute = useMatchRoute();
  const params = { owner: repo.owner, repo: repo.name };
  const base = "/$owner/$repo";
  const onCommits = Boolean(
    matchRoute({ to: `${base}/commits/$`, fuzzy: true }) || matchRoute({ to: `${base}/commit/$sha` }),
  );
  const onReleases = Boolean(matchRoute({ to: `${base}/releases` }));
  const tabs = [
    { key: "code", label: m.repo_tab_code(), icon: BookMarked, active: !onCommits && !onReleases, to: base },
    {
      key: "commits",
      label: m.repo_tab_commits(),
      icon: GitCommitHorizontal,
      active: onCommits,
      to: `${base}/commits/$`,
    },
    {
      key: "releases",
      label: m.repo_tab_releases(),
      icon: Tag,
      active: onReleases,
      to: `${base}/releases`,
      count: repo.releases,
    },
  ] as const;
  return (
    <nav aria-label={m.repo_tabs_label()} className="-mb-px flex gap-6">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          to={tab.to}
          params={{ ...params, _splat: repo.defaultBranch }}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            TAB,
            tab.active
              ? "border-foreground font-medium text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          <tab.icon aria-hidden="true" className="size-4" />
          {tab.label}
          {"count" in tab && tab.count > 0 ? (
            <span className="rounded-full bg-muted px-1.5 text-xs text-muted-foreground">{tab.count}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

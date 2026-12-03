import { Link, useMatchRoute } from "@tanstack/react-router";
import { BookMarked, CircleDot, CirclePlay, GitCommitHorizontal, GitPullRequest, Tag } from "lucide-react";
import { cn } from "~/lib/cn.ts";
import { formatCount } from "~/lib/format.ts";
import type { Repo } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";

const TAB = "flex items-center gap-2 border-b-2 px-1 pb-2.5 text-[13.5px] whitespace-nowrap transition-colors";

/** Tabs unter dem Repo-Kopf; Issues, Pull Requests und Actions nur, wenn das Repo sie in Forgejo hat */
export function RepoTabs({ repo }: { repo: Repo }) {
  const matchRoute = useMatchRoute();
  const locale = getLocale();
  const params = { owner: repo.owner, repo: repo.name };
  const base = "/$owner/$repo";
  const onCommits = Boolean(
    matchRoute({ to: `${base}/commits/$`, fuzzy: true }) || matchRoute({ to: `${base}/commit/$sha` }),
  );
  const onIssues = Boolean(
    matchRoute({ to: `${base}/issues`, fuzzy: true }) || matchRoute({ to: `${base}/milestones` }),
  );
  const onPulls = Boolean(matchRoute({ to: `${base}/pulls`, fuzzy: true }));
  const onReleases = Boolean(matchRoute({ to: `${base}/releases` }));
  const onActions = Boolean(matchRoute({ to: `${base}/actions`, fuzzy: true }));
  const tabs = [
    {
      key: "code",
      label: m.repo_tab_code(),
      icon: BookMarked,
      active: !onCommits && !onIssues && !onPulls && !onReleases && !onActions,
      to: base,
      count: 0,
    },
    ...(repo.hasIssues
      ? [
          {
            key: "issues",
            label: m.repo_tab_issues(),
            icon: CircleDot,
            active: onIssues,
            to: `${base}/issues`,
            count: repo.openIssues,
          } as const,
        ]
      : []),
    ...(repo.hasPulls
      ? [
          {
            key: "pulls",
            label: m.repo_tab_pulls(),
            icon: GitPullRequest,
            active: onPulls,
            to: `${base}/pulls`,
            count: repo.openPulls,
          } as const,
        ]
      : []),
    ...(repo.hasActions
      ? [
          {
            key: "actions",
            label: m.repo_tab_actions(),
            icon: CirclePlay,
            active: onActions,
            to: `${base}/actions`,
            count: 0,
          } as const,
        ]
      : []),
    {
      key: "commits",
      label: m.repo_tab_commits(),
      icon: GitCommitHorizontal,
      active: onCommits,
      to: `${base}/commits/$`,
      count: 0,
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
    <nav aria-label={m.repo_tabs_label()} className="-mb-px flex gap-6 overflow-x-auto">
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
          {tab.count > 0 ? (
            <span className="rounded-full bg-muted px-1.5 text-xs text-muted-foreground">
              {formatCount(tab.count, locale)}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

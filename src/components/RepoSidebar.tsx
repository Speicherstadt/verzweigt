import { Link } from "@tanstack/react-router";
import { Globe, HardDrive, Scale, Tag } from "lucide-react";
import { commitTitle, formatBytes } from "~/lib/format.ts";
import type { CommitSummary, Repo } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { Avatar } from "./Avatar.tsx";
import { RelativeTime } from "./RelativeTime.tsx";
import { Badge } from "./ui/badge.tsx";

/** „Über“ und „Letzte Commits“ rechts neben Dateiliste und README */
export function RepoSidebar({ repo, commits }: { repo: Repo; commits: CommitSummary[] }) {
  const locale = getLocale();
  return (
    <aside className="flex flex-col gap-6" aria-label={m.about()}>
      <section className="flex flex-col gap-3">
        <h2 className="text-[15px] font-semibold">{m.about()}</h2>
        {repo.description ? (
          <p className="text-subtle-foreground">{repo.description}</p>
        ) : (
          <p className="text-muted-foreground">{m.no_description()}</p>
        )}
        {repo.website ? (
          <a
            href={repo.website}
            rel="noopener noreferrer nofollow"
            className="flex items-center gap-2 font-medium text-accent hover:underline"
          >
            <Globe aria-hidden="true" className="size-4" />
            <span className="truncate">{repo.website.replace(/^https?:\/\//, "")}</span>
          </a>
        ) : null}
        {repo.topics.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5" aria-label={m.topics()}>
            {repo.topics.map((topic) => (
              <li key={topic}>
                <Badge variant="accent">{topic}</Badge>
              </li>
            ))}
          </ul>
        ) : null}
        <ul className="flex flex-col gap-2 text-muted-foreground">
          {repo.language ? (
            <li className="flex items-center gap-2">
              <Scale aria-hidden="true" className="size-4" />
              {repo.language}
            </li>
          ) : null}
          <li className="flex items-center gap-2">
            <HardDrive aria-hidden="true" className="size-4" />
            {formatBytes(repo.size, locale)}
          </li>
          {repo.releases > 0 ? (
            <li>
              <Link
                to="/$owner/$repo/releases"
                params={{ owner: repo.owner, repo: repo.name }}
                className="flex items-center gap-2 hover:text-foreground"
              >
                <Tag aria-hidden="true" className="size-4" />
                {m.releases_count({ count: String(repo.releases) })}
              </Link>
            </li>
          ) : null}
        </ul>
      </section>
      {commits.length > 0 ? (
        <section className="flex flex-col gap-3 border-t border-border pt-5">
          <h2 className="text-[15px] font-semibold">{m.latest_commits()}</h2>
          <ul className="flex flex-col gap-3">
            {commits.map((commit) => (
              <li key={commit.sha} className="flex gap-2.5">
                <Avatar src={commit.authorAvatar} name={commit.authorName} size={20} className="mt-0.5" />
                <span className="flex min-w-0 flex-col">
                  <Link
                    to="/$owner/$repo/commit/$sha"
                    params={{ owner: repo.owner, repo: repo.name, sha: commit.sha }}
                    className="truncate hover:underline"
                  >
                    {commitTitle(commit.message)}
                  </Link>
                  <span className="text-xs text-muted-foreground">
                    {commit.authorLogin || commit.authorName} · <RelativeTime iso={commit.date} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </aside>
  );
}

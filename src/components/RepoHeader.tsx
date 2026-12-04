import { Link, useLocation, useMatches, useMatchRoute } from "@tanstack/react-router";
import { Archive, BookMarked, GitFork, Globe, Lock } from "lucide-react";
import { RUN_STATUSES, type RunStatus } from "~/lib/action-types.ts";
import type { Page } from "~/lib/forgejo-links.ts";
import type { Repo } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { CloneButton } from "./CloneButton.tsx";
import { OpenInForgejo } from "./OpenInForgejo.tsx";
import { RepoSocialButtons } from "./RepoSocialButtons.tsx";
import { RepoTabs } from "./RepoTabs.tsx";
import { SETTINGS_SECTIONS } from "./settings/sections.ts";
import { TransferNotice } from "./settings/TransferNotice.tsx";
import { Badge } from "./ui/badge.tsx";

/** Kopf eines Repos wie in der Vorlage: Pfad, Kennzeichen, Kennzahlen, Klonen, Tabs */
export function RepoHeader({ repo }: { repo: Repo }) {
  const params = { owner: repo.owner, repo: repo.name };
  const forgejoPage = useForgejoPage(params);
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
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <RepoSocialButtons repo={repo} />
          <OpenInForgejo page={forgejoPage} />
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
      {repo.transfer && (repo.transfer.canAnswer || repo.canAdmin) ? <TransferNotice repo={repo} /> : null}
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

/**
 * „In Forgejo öffnen“ steht einmal je Seite, hier im Kopf, und zeigt auf die Unterseite, auf der man ist, wo Forgejo
 * dieselbe hat. Ordner, Dateien, Verlauf und Commit kennen Ref, Art des Refs und SHA erst nach dem Laden; ihr Loader
 * gibt die Seite deshalb in seinen Daten als `forgejoPage` mit.
 */
function useForgejoPage(params: { owner: string; repo: string }): Page {
  const matchRoute = useMatchRoute();
  const search = useLocation({ select: (location) => location.search as Record<string, unknown> });
  const loaded = useMatches({ select: (matches) => matches.map(forgejoPageOf).findLast(Boolean) });
  if (loaded) return loaded;
  const issue = matchRoute({ to: "/$owner/$repo/issues/$number" });
  if (issue && /^\d+$/.test(issue.number)) return { kind: "issue", ...params, number: Number(issue.number) };
  if (matchRoute({ to: "/$owner/$repo/issues/new" })) return { kind: "new-issue", ...params };
  if (matchRoute({ to: "/$owner/$repo/issues" })) return { kind: "issues", ...params };
  if (matchRoute({ to: "/$owner/$repo/milestones" })) return { kind: "milestones", ...params };
  if (matchRoute({ to: "/$owner/$repo/labels" })) return { kind: "labels", ...params };
  if (matchRoute({ to: "/$owner/$repo/releases/new" })) return { kind: "new-release", ...params };
  if (matchRoute({ to: "/$owner/$repo/releases" })) return { kind: "releases", ...params };
  if (matchRoute({ to: "/$owner/$repo/branches" })) return { kind: "branches", ...params };
  const pull = matchRoute({ to: "/$owner/$repo/pulls/$number", fuzzy: true });
  if (pull && /^\d+$/.test(pull.number)) {
    const number = Number(pull.number);
    if (matchRoute({ to: "/$owner/$repo/pulls/$number/files" }))
      return { kind: "pull", ...params, number, tab: "files" };
    if (matchRoute({ to: "/$owner/$repo/pulls/$number/commits" }))
      return { kind: "pull", ...params, number, tab: "commits" };
    return { kind: "pull", ...params, number };
  }
  if (matchRoute({ to: "/$owner/$repo/pulls" })) return { kind: "pulls", ...params };
  const run = matchRoute({ to: "/$owner/$repo/actions/runs/$run" });
  if (run && /^\d+$/.test(run.run)) {
    const job = typeof search.job === "number" ? search.job : undefined;
    return { kind: "action-run", ...params, number: Number(run.run), job };
  }
  const settings = SETTINGS_SECTIONS.find((section) => matchRoute({ to: section.to }));
  if (settings) return { kind: "settings", ...params, section: settings.forgejo };
  if (matchRoute({ to: "/$owner/$repo/actions" })) {
    const workflow = typeof search.workflow === "string" ? search.workflow : undefined;
    const status = RUN_STATUSES.find((value: RunStatus) => value === search.status);
    return { kind: "actions", ...params, workflow, status };
  }
  return { kind: "repo", ...params };
}

function forgejoPageOf(match: { loaderData?: unknown }): Page | undefined {
  const data = match.loaderData;
  return data && typeof data === "object" && "forgejoPage" in data ? (data.forgejoPage as Page) : undefined;
}

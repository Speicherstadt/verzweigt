import type { CommitSummary, Entry, Owner, Repo, RepoSummary, Viewer } from "../../lib/types.ts";
import type { components } from "./schema.gen.ts";

/** Übersetzt Antworten von Forgejo in die kleinen Typen der Oberfläche (src/lib/types.ts) */

type S = components["schemas"];

export function toOwner(user: S["User"] | S["Organization"], isOrg: boolean): Owner {
  const u = user as S["User"] & S["Organization"];
  return {
    login: u.login ?? u.name ?? u.username ?? "",
    fullName: u.full_name ?? "",
    avatar: u.avatar_url ?? "",
    description: u.description ?? "",
    website: u.website ?? "",
    location: u.location ?? "",
    isOrg,
    id: u.id ?? 0,
  };
}

/** Die angemeldete Person aus GET /user */
export function toViewer(user: S["User"]): Viewer | null {
  if (!user.id || !user.login) return null;
  return {
    id: user.id,
    login: user.login,
    fullName: user.full_name ?? "",
    avatar: user.avatar_url ?? "",
    isAdmin: user.is_admin ?? false,
  };
}

export function toRepoSummary(repo: S["Repository"]): RepoSummary {
  return {
    owner: repo.owner?.login ?? "",
    name: repo.name ?? "",
    description: repo.description ?? "",
    private: repo.private ?? false,
    fork: repo.fork ?? false,
    mirror: repo.mirror ?? false,
    archived: repo.archived ?? false,
    stars: repo.stars_count ?? 0,
    forks: repo.forks_count ?? 0,
    language: repo.language ?? "",
    updatedAt: repo.updated_at ?? "",
  };
}

export function toRepo(repo: S["Repository"]): Repo {
  return {
    ...toRepoSummary(repo),
    defaultBranch: repo.default_branch ?? "main",
    website: repo.website ?? "",
    topics: repo.topics ?? [],
    originalUrl: repo.original_url ?? "",
    cloneUrl: repo.clone_url ?? "",
    sshUrl: repo.ssh_url ?? "",
    empty: repo.empty ?? false,
    size: (repo.size ?? 0) * 1024,
    releases: repo.release_counter ?? 0,
    openIssues: repo.open_issues_count ?? 0,
    openPulls: repo.open_pr_counter ?? 0,
    template: repo.template ?? false,
    parent: repo.parent?.full_name ?? "",
    // Mit externem Tracker liegen die Issues woanders; Verzweigt zeigt dann keinen Tab
    hasIssues: (repo.has_issues ?? false) && !repo.external_tracker,
    hasPulls: repo.has_pull_requests ?? false,
    hasActions: repo.has_actions ?? false,
    watchers: repo.watchers_count ?? 0,
    canPush: repo.permissions?.push ?? false,
    canAdmin: repo.permissions?.admin ?? false,
    transfer: repo.repo_transfer
      ? {
          doer: repo.repo_transfer.doer?.login ?? "",
          recipient: repo.repo_transfer.recipient?.login ?? "",
          canAnswer: false,
        }
      : null,
  };
}

const ENTRY_TYPES = new Set(["file", "dir", "symlink", "submodule"]);

export function toEntry(content: S["ContentsResponse"]): Entry {
  return {
    name: content.name ?? "",
    path: content.path ?? "",
    type: (ENTRY_TYPES.has(content.type ?? "") ? content.type : "file") as Entry["type"],
    size: content.size ?? 0,
    lastCommitSha: content.last_commit_sha ?? "",
    lastCommitWhen: content.last_commit_when ?? "",
  };
}

/** Ordner zuerst, dann Dateien, jeweils nach Namen wie im Forgejo-UI */
export function sortEntries(entries: Entry[]): Entry[] {
  const rank = (entry: Entry) => (entry.type === "dir" || entry.type === "submodule" ? 0 : 1);
  return [...entries].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "en", { numeric: true }));
}

export function toCommitSummary(commit: S["Commit"]): CommitSummary {
  return {
    sha: commit.sha ?? "",
    message: commit.commit?.message ?? "",
    authorName: commit.commit?.author?.name ?? commit.author?.full_name ?? "",
    authorLogin: commit.author?.login ?? "",
    authorAvatar: commit.author?.avatar_url ?? "",
    date: commit.commit?.author?.date ?? commit.created ?? "",
  };
}

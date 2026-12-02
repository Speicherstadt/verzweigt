import type { RefKind } from "./paths.ts";

/**
 * Die Daten, die Server-Funktionen an die Seiten geben: nur die Felder, die die Oberfläche zeigt, damit die Antworten
 * klein bleiben. Gemeinsam für Server und Browser, ohne Abhängigkeit vom erzeugten Schema.
 */

export type Owner = {
  login: string;
  fullName: string;
  avatar: string;
  description: string;
  website: string;
  location: string;
  isOrg: boolean;
  id: number;
};

export type RepoSummary = {
  owner: string;
  name: string;
  description: string;
  private: boolean;
  fork: boolean;
  mirror: boolean;
  archived: boolean;
  stars: number;
  forks: number;
  language: string;
  updatedAt: string;
};

export type Repo = RepoSummary & {
  defaultBranch: string;
  website: string;
  topics: string[];
  originalUrl: string;
  cloneUrl: string;
  sshUrl: string;
  empty: boolean;
  size: number;
  releases: number;
  openIssues: number;
  openPulls: number;
  template: boolean;
  parent: string;
  hasIssues: boolean;
  watchers: number;
  /** Die angemeldete Person darf schreiben (Labels, Meilensteine, fremde Issues schließen) */
  canPush: boolean;
};

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  /** Forgejo hat die Suche gedrosselt; die Liste ist leer oder ungefiltert (siehe searchRepos) */
  limited?: boolean;
};

export type Entry = {
  name: string;
  path: string;
  type: "file" | "dir" | "symlink" | "submodule";
  size: number;
  lastCommitSha: string;
  lastCommitWhen: string;
};

export type CommitSummary = {
  sha: string;
  message: string;
  authorName: string;
  authorLogin: string;
  authorAvatar: string;
  date: string;
};

export type RefInfo = { ref: string; kind: RefKind; commit: string };

export type Tree = { ref: RefInfo; path: string; entries: Entry[] };

export type Blob =
  | { kind: "code"; lines: string[]; size: number; language: string; lineCount: number }
  | { kind: "markdown"; html: string; lines: string[]; size: number; lineCount: number }
  | { kind: "image"; size: number }
  | { kind: "binary"; size: number }
  | { kind: "large"; size: number };

export type DiffFile = {
  oldName: string;
  newName: string;
  status: "added" | "deleted" | "modified" | "renamed";
  additions: number;
  deletions: number;
  binary: boolean;
  /** Unified Diff dieser Datei ab der Zeile „diff --git“; leer, wenn zu groß */
  patch: string;
};

export type CommitDetail = CommitSummary & {
  parents: string[];
  committerName: string;
  stats: { additions: number; deletions: number; files: number };
  files: DiffFile[];
  truncated: boolean;
};

export type ReleaseAsset = { name: string; size: number; downloads: number; url: string };

export type Release = {
  id: number;
  tag: string;
  name: string;
  html: string;
  draft: boolean;
  prerelease: boolean;
  publishedAt: string;
  author: string;
  assets: ReleaseAsset[];
  zip: string;
  tarball: string;
};

export type AppInfo = {
  forgejoUrl: string;
  theme: "neutral" | "speicherstadt";
  instance: string;
  version: string;
  /** Die Anmeldung ist eingerichtet (config.ts, loginConfig) */
  loginEnabled: boolean;
};

/** Die angemeldete Person */
export type Viewer = { id: number; login: string; fullName: string; avatar: string; isAdmin: boolean };

/** Arten von Aktivität, die das Dashboard beschreibt; alle anderen zeigt es als „other“ */
export const ACTIVITY_OPS = [
  "create_repo",
  "rename_repo",
  "star_repo",
  "commit_repo",
  "push_tag",
  "delete_tag",
  "delete_branch",
  "create_issue",
  "comment_issue",
  "close_issue",
  "reopen_issue",
  "create_pull_request",
  "comment_pull",
  "merge_pull_request",
  "close_pull_request",
  "reopen_pull_request",
  "approve_pull_request",
  "reject_pull_request",
  "publish_release",
] as const;

export type ActivityOp = (typeof ACTIVITY_OPS)[number] | "other";

export type Activity = {
  id: number;
  op: ActivityOp;
  actor: { login: string; avatar: string };
  owner: string;
  repo: string;
  /** Branch oder Tag ohne refs/heads/ bzw. refs/tags/ */
  ref: string;
  /** Nummer des Issues oder Pull Requests */
  number: number;
  /** Titel des Issues, Pull Requests oder Releases, gekürzter Kommentar */
  text: string;
  commits: { sha: string; message: string }[];
  createdAt: string;
};

export type Person = { login: string; avatar: string };

export type Label = { id: number; name: string; color: string; description: string; exclusive: boolean };

export type Milestone = {
  id: number;
  title: string;
  description: string;
  state: "open" | "closed";
  openIssues: number;
  closedIssues: number;
  dueOn: string;
  closedAt: string;
};

export type IssueSummary = {
  owner: string;
  repo: string;
  number: number;
  title: string;
  state: "open" | "closed";
  author: Person;
  labels: Label[];
  milestone: { id: number; title: string } | null;
  assignees: Person[];
  comments: number;
  isPull: boolean;
  createdAt: string;
  updatedAt: string;
  closedAt: string;
};

export type Issue = IssueSummary & {
  /** Rohtext zum Bearbeiten und gerendertes, gesäubertes HTML */
  body: string;
  bodyHtml: string;
  locked: boolean;
};

export type TimelineKind =
  | "comment"
  | "close"
  | "reopen"
  | "label"
  | "milestone"
  | "assignee"
  | "title"
  | "commit_ref"
  | "issue_ref";

export type TimelineItem = {
  id: number;
  kind: TimelineKind;
  actor: Person;
  createdAt: string;
  updatedAt: string;
  body: string;
  bodyHtml: string;
  label: Label | null;
  /** Label oder Zuständige(r) hinzugefügt (true) oder entfernt (false) */
  added: boolean;
  milestone: string;
  oldMilestone: string;
  assignee: Person | null;
  oldTitle: string;
  newTitle: string;
  commitSha: string;
  ref: { owner: string; repo: string; number: number; title: string; isPull: boolean } | null;
};

export type IssuePage = {
  issue: Issue;
  timeline: TimelineItem[];
  /** Labels und offene Meilensteine des Repos, für die Auswahl in der Seitenleiste */
  labels: Label[];
  milestones: Milestone[];
  /** Repo archiviert: nichts lässt sich ändern */
  archived: boolean;
  /** Schreibrecht am nicht archivierten Repo: Labels, Meilenstein, Schließen fremder Issues */
  canTriage: boolean;
  /** Angemeldet, Repo nicht archiviert und Issue nicht gesperrt (oder mit Schreibrecht) */
  canComment: boolean;
};

export type NotificationType = "issue" | "pull" | "commit" | "repository";

export type Notification = {
  id: number;
  unread: boolean;
  pinned: boolean;
  type: NotificationType;
  title: string;
  /** open, closed oder merged; leer bei Commits und Repos */
  state: string;
  owner: string;
  repo: string;
  /** Nummer des Issues oder Pull Requests, sonst null */
  number: number | null;
  updatedAt: string;
};

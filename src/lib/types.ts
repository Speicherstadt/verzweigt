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

export type AppInfo = { forgejoUrl: string; theme: "neutral" | "speicherstadt"; instance: string; version: string };

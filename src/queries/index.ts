import { queryOptions } from "@tanstack/react-query";
import { getAppInfo } from "~/server/fns/app.ts";
import { getCommit, getCommits, getLatestCommits } from "~/server/fns/commits.ts";
import { getBlob, getReadme, getRootEntries, getTree } from "~/server/fns/files.ts";
import { listRefs } from "~/server/fns/refs.ts";
import { getReleases } from "~/server/fns/releases.ts";
import { getOwner, getRepo, type RepoSearch, searchRepos } from "~/server/fns/repos.ts";

/**
 * Abfragen für TanStack Query, eine je Datenart. Loader rufen ensureQueryData (SSR und Vorladen beim Hover), Seiten
 * useSuspenseQuery mit denselben Optionen. Die Schlüssel beginnen mit der Art, dann Owner und Repo.
 */

type RepoKey = { owner: string; repo: string };
type SplatKey = RepoKey & { splat: string };

export const appInfoQuery = () =>
  queryOptions({ queryKey: ["app"], queryFn: () => getAppInfo(), staleTime: Number.POSITIVE_INFINITY });

export const repoSearchQuery = (search: RepoSearch) =>
  queryOptions({ queryKey: ["repos", search], queryFn: () => searchRepos({ data: search }) });

export const ownerQuery = (owner: string) =>
  queryOptions({ queryKey: ["owner", owner], queryFn: () => getOwner({ data: { owner } }) });

export const repoQuery = ({ owner, repo }: RepoKey) =>
  queryOptions({ queryKey: ["repo", owner, repo], queryFn: () => getRepo({ data: { owner, repo } }) });

export const rootEntriesQuery = ({ owner, repo, ref }: RepoKey & { ref: string }) =>
  queryOptions({
    queryKey: ["root", owner, repo, ref],
    queryFn: () => getRootEntries({ data: { owner, repo, ref } }),
  });

export const readmeQuery = ({ owner, repo, ref, name }: RepoKey & { ref: string; name: string }) =>
  queryOptions({
    queryKey: ["readme", owner, repo, ref, name],
    queryFn: () => getReadme({ data: { owner, repo, ref, name } }),
  });

export const latestCommitsQuery = ({ owner, repo, ref }: RepoKey & { ref: string }) =>
  queryOptions({
    queryKey: ["latest-commits", owner, repo, ref],
    queryFn: () => getLatestCommits({ data: { owner, repo, ref } }),
  });

export const treeQuery = ({ owner, repo, splat }: SplatKey) =>
  queryOptions({ queryKey: ["tree", owner, repo, splat], queryFn: () => getTree({ data: { owner, repo, splat } }) });

export const blobQuery = ({ owner, repo, splat }: SplatKey) =>
  queryOptions({ queryKey: ["blob", owner, repo, splat], queryFn: () => getBlob({ data: { owner, repo, splat } }) });

export const refsQuery = ({ owner, repo }: RepoKey) =>
  queryOptions({ queryKey: ["refs", owner, repo], queryFn: () => listRefs({ data: { owner, repo } }) });

export const commitsQuery = ({ owner, repo, splat, page }: SplatKey & { page: number }) =>
  queryOptions({
    queryKey: ["commits", owner, repo, splat, page],
    queryFn: () => getCommits({ data: { owner, repo, splat, page } }),
  });

export const commitQuery = ({ owner, repo, sha }: RepoKey & { sha: string }) =>
  queryOptions({
    queryKey: ["commit", owner, repo, sha],
    queryFn: () => getCommit({ data: { owner, repo, sha } }),
    staleTime: Number.POSITIVE_INFINITY,
  });

export const releasesQuery = ({ owner, repo, page }: RepoKey & { page: number }) =>
  queryOptions({
    queryKey: ["releases", owner, repo, page],
    queryFn: () => getReleases({ data: { owner, repo, page } }),
  });

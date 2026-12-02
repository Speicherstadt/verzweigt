import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, stripSearchParams } from "@tanstack/react-router";
import { FileArchive, Package, Paperclip, Tag } from "lucide-react";
import { z } from "zod";
import { EmptyState } from "~/components/EmptyState.tsx";
import { Markdown } from "~/components/Markdown.tsx";
import { OpenInForgejo } from "~/components/OpenInForgejo.tsx";
import { Pagination } from "~/components/Pagination.tsx";
import { RelativeTime } from "~/components/RelativeTime.tsx";
import { Badge } from "~/components/ui/badge.tsx";
import { formatBytes, formatCount } from "~/lib/format.ts";
import { pageTitle } from "~/lib/title.ts";
import type { Release } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { releasesQuery } from "~/queries/index.ts";

const searchSchema = z.object({ page: z.number().int().min(1).default(1).catch(1) });

export const Route = createFileRoute("/$owner/$repo/releases")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ page: 1 })] },
  loaderDeps: ({ search }) => ({ page: search.page }),
  loader: ({ context, params, deps }) =>
    context.queryClient.ensureQueryData(releasesQuery({ ...params, page: deps.page })),
  head: ({ params }) => pageTitle(m.repo_tab_releases(), `${params.owner}/${params.repo}`),
  component: ReleasesPage,
});

function ReleasesPage() {
  const params = Route.useParams();
  const { page } = Route.useSearch();
  const { data } = useSuspenseQuery(releasesQuery({ ...params, page }));
  return (
    <div className="flex flex-col gap-5 px-6 pt-6 pb-12 md:px-9">
      <div className="flex items-center">
        <OpenInForgejo page={{ kind: "releases", ...params }} className="ml-auto" />
      </div>
      {data.items.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState icon={<Package aria-hidden="true" />} title={m.releases_empty()} />
        </div>
      ) : (
        data.items.map((release) => (
          <ReleaseCard key={release.id} owner={params.owner} repo={params.repo} release={release} />
        ))
      )}
      <Pagination
        page={data.page}
        total={data.total}
        limit={data.limit}
        link={(next) => ({ to: "/$owner/$repo/releases", params, search: { page: next } })}
      />
    </div>
  );
}

function ReleaseCard({ owner, repo, release }: { owner: string; repo: string; release: Release }) {
  const locale = getLocale();
  return (
    <article
      className="overflow-hidden rounded-xl border border-border bg-surface"
      aria-labelledby={`release-${release.id}`}
    >
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
        <h2 id={`release-${release.id}`} className="text-lg font-semibold">
          {release.name}
        </h2>
        {release.prerelease ? <Badge variant="warning">{m.release_prerelease()}</Badge> : null}
        <Link
          to="/$owner/$repo/tree/$"
          params={{ owner, repo, _splat: release.tag }}
          className="flex items-center gap-1 font-mono text-[13px] text-muted-foreground hover:text-foreground"
        >
          <Tag aria-hidden="true" className="size-3.5" />
          {release.tag}
        </Link>
        <span className="ml-auto text-[13px] text-muted-foreground">
          {release.author ? `${release.author} · ` : ""}
          <RelativeTime iso={release.publishedAt} />
        </span>
      </header>
      {release.html ? <Markdown html={release.html} className="px-5 py-4" /> : null}
      <section className="border-t border-border px-5 py-3" aria-label={m.release_assets()}>
        <h3 className="flex items-center gap-2 pb-2 text-[13px] font-medium text-muted-foreground">
          <Paperclip aria-hidden="true" className="size-3.5" />
          {m.release_assets()}
        </h3>
        <ul className="flex flex-col">
          {release.assets.map((asset) => (
            <li key={asset.url} className="flex items-center gap-3 border-b border-border-subtle py-1.5 last:border-0">
              <Package aria-hidden="true" className="size-4 text-muted-foreground" />
              <a href={asset.url} className="min-w-0 flex-1 truncate font-medium hover:underline">
                {asset.name}
              </a>
              <span className="text-[13px] text-muted-foreground">{formatBytes(asset.size, locale)}</span>
              <span className="w-28 text-right text-[13px] text-muted-foreground">
                {m.release_downloads({ count: formatCount(asset.downloads, locale) })}
              </span>
            </li>
          ))}
          {[
            { url: release.zip, label: m.release_source_zip() },
            { url: release.tarball, label: m.release_source_tar() },
          ].map((archive) => (
            <li
              key={archive.url}
              className="flex items-center gap-3 border-b border-border-subtle py-1.5 last:border-0"
            >
              <FileArchive aria-hidden="true" className="size-4 text-muted-foreground" />
              <a href={archive.url} className="min-w-0 flex-1 truncate hover:underline">
                {archive.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}

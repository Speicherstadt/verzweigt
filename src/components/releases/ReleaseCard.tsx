import { Link } from "@tanstack/react-router";
import { ExternalLink, FileArchive, Package, Paperclip, Pencil, Tag } from "lucide-react";
import { formatBytes, formatCount } from "~/lib/format.ts";
import type { Release } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { deleteRelease } from "~/server/fns/releases.ts";
import { Markdown } from "../Markdown.tsx";
import { RelativeTime } from "../RelativeTime.tsx";
import { ConfirmButton } from "../settings/SettingsPanel.tsx";
import { Badge } from "../ui/badge.tsx";
import { buttonVariants } from "../ui/button.tsx";
import { RELEASE_FAILURE_TEXT, useReleaseAction } from "./use-release-action.ts";

type RepoKey = { owner: string; repo: string };

/**
 * Ein Release der Liste mit Notizen, Anhängen und Quellarchiven. Wer schreiben darf, bearbeitet es auf eigener Seite
 * und löscht es hier nach Rückfrage; der Tag bleibt dabei stehen (DeleteRelease in routers/api/v1/repo/release.go).
 */
export function ReleaseCard({ repoKey, release, canWrite }: { repoKey: RepoKey; release: Release; canWrite: boolean }) {
  const locale = getLocale();
  const remove = useReleaseAction(
    repoKey,
    () => deleteRelease({ data: { ...repoKey, id: release.id } }),
    RELEASE_FAILURE_TEXT,
  );
  return (
    <article
      className="overflow-hidden rounded-xl border border-border bg-surface"
      aria-labelledby={`release-${release.id}`}
    >
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
        <h2 id={`release-${release.id}`} className="text-lg font-semibold">
          {release.name}
        </h2>
        {release.draft ? <Badge>{m.release_draft()}</Badge> : null}
        {release.prerelease ? <Badge variant="warning">{m.release_prerelease()}</Badge> : null}
        {release.draft ? (
          // Den Tag eines Entwurfs legt Forgejo erst beim Veröffentlichen an (createTag in services/release/release.go)
          <span className="flex items-center gap-1 font-mono text-[13px] text-muted-foreground">
            <Tag aria-hidden="true" className="size-3.5" />
            {release.tag}
          </span>
        ) : (
          <Link
            to="/$owner/$repo/tree/$"
            params={{ ...repoKey, _splat: release.tag }}
            className="flex items-center gap-1 font-mono text-[13px] text-muted-foreground hover:text-foreground"
          >
            <Tag aria-hidden="true" className="size-3.5" />
            {release.tag}
          </Link>
        )}
        <span className="ml-auto text-[13px] text-muted-foreground">
          {release.author ? `${release.author} · ` : ""}
          <RelativeTime iso={release.publishedAt} />
        </span>
        {canWrite ? (
          <span className="flex gap-2">
            <Link
              to="/$owner/$repo/releases/$release/edit"
              params={{ ...repoKey, release: String(release.id) }}
              aria-label={m.release_edit_named({ name: release.name })}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Pencil aria-hidden="true" />
              {m.release_edit()}
            </Link>
            <ConfirmButton
              title={m.release_delete_title({ name: release.name })}
              text={m.release_delete_text()}
              confirmLabel={m.release_delete()}
              aria-label={m.release_delete_named({ name: release.name })}
              disabled={remove.mutation.isPending}
              onConfirm={() => remove.mutation.mutate(undefined)}
            >
              {m.release_delete()}
            </ConfirmButton>
          </span>
        ) : null}
      </header>
      {remove.error ? (
        <p role="alert" className="border-b border-border px-5 py-2.5 text-deleted-foreground">
          {remove.error}
        </p>
      ) : null}
      {release.html ? <Markdown html={release.html} className="px-5 py-4" /> : null}
      {release.draft && release.assets.length === 0 ? null : (
        <section className="border-t border-border px-5 py-3" aria-label={m.release_assets()}>
          <h3 className="flex items-center gap-2 pb-2 text-[13px] font-medium text-muted-foreground">
            <Paperclip aria-hidden="true" className="size-3.5" />
            {m.release_assets()}
          </h3>
          <ul className="flex flex-col">
            {release.assets.map((asset) => (
              <li key={asset.id} className="flex items-center gap-3 border-b border-border-subtle py-1.5 last:border-0">
                {asset.external ? (
                  <ExternalLink aria-hidden="true" className="size-4 text-muted-foreground" />
                ) : (
                  <Package aria-hidden="true" className="size-4 text-muted-foreground" />
                )}
                <a
                  href={asset.url}
                  className="min-w-0 flex-1 truncate font-medium hover:underline"
                  {...(asset.external ? { rel: "noopener noreferrer" } : { download: asset.name })}
                >
                  {asset.name}
                </a>
                {asset.external ? null : (
                  <span className="text-[13px] text-muted-foreground">{formatBytes(asset.size, locale)}</span>
                )}
                <span className="w-28 text-right text-[13px] text-muted-foreground">
                  {m.release_downloads({ count: formatCount(asset.downloads, locale) })}
                </span>
              </li>
            ))}
            {(release.draft
              ? []
              : [
                  { url: release.zip, label: m.release_source_zip() },
                  { url: release.tarball, label: m.release_source_tar() },
                ]
            ).map((archive) => (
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
      )}
    </article>
  );
}

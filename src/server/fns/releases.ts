import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Page, Release } from "../../lib/types.ts";
import { config } from "../config.ts";
import { call, forgejo } from "../forgejo/client.ts";
import { renderMarkdown } from "../markdown.ts";
import { unwrap, unwrapPage } from "./shared.ts";

export const RELEASES_PER_PAGE = 10;

export const getReleases = createServerFn({ method: "GET" })
  .validator(z.object({ owner: z.string().min(1), repo: z.string().min(1), page: z.number().int().min(1).default(1) }))
  .handler(async ({ data }): Promise<Page<Release>> => {
    const result = await call(() =>
      forgejo().GET("/repos/{owner}/{repo}/releases", {
        params: {
          path: { owner: data.owner, repo: data.repo },
          query: { page: data.page, limit: RELEASES_PER_PAGE, draft: false },
        },
      }),
    );
    const { data: releases, total } = unwrapPage(result);
    const forgejoUrl = config().FORGEJO_URL;
    const items = await Promise.all(
      releases.map(async (release): Promise<Release> => {
        const tag = release.tag_name ?? "";
        const html = release.body
          ? unwrap(await renderMarkdown(release.body, { owner: data.owner, repo: data.repo, ref: tag }))
          : "";
        const base = `${forgejoUrl}/${encodeURIComponent(data.owner)}/${encodeURIComponent(data.repo)}/archive/${encodeURIComponent(tag)}`;
        return {
          id: release.id ?? 0,
          tag,
          name: release.name || tag,
          html,
          draft: release.draft ?? false,
          prerelease: release.prerelease ?? false,
          publishedAt: release.published_at ?? release.created_at ?? "",
          author: release.author?.login ?? "",
          assets: (release.assets ?? []).map((asset) => ({
            name: asset.name ?? "",
            size: asset.size ?? 0,
            downloads: asset.download_count ?? 0,
            url: asset.browser_download_url ?? "",
          })),
          zip: `${base}.zip`,
          tarball: `${base}.tar.gz`,
        };
      }),
    );
    return { items, total, page: data.page, limit: RELEASES_PER_PAGE };
  });

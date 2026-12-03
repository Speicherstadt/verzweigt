import { useNavigate } from "@tanstack/react-router";
import { Hourglass, Search } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import type { Page, RepoSummary } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import type { RepoSort } from "~/server/fns/repos.ts";
import { Pagination } from "./Pagination.tsx";
import { RepoList } from "./RepoList.tsx";

export type RepoBrowserSearch = { q: string; sort: RepoSort; page: number };

const SORT_LABELS: Record<RepoSort, () => string> = {
  updated: m.sort_updated,
  alpha: m.sort_alpha,
  stars: m.sort_stars,
  created: m.sort_created,
  size: m.sort_size,
};

/**
 * Suche, Sortierung und Liste der Repos in einer Karte; Suchbegriff, Sortierung und Seite stehen in der URL, damit
 * die Ansicht teilbar ist und der Router sie vorlädt. `to` ist die Route der Seite (Erkunden oder Owner).
 */
export function RepoBrowser({
  title,
  data,
  search,
  showOwner,
  linkTo,
}: {
  title: string;
  data: Page<RepoSummary>;
  search: RepoBrowserSearch;
  showOwner: boolean;
  linkTo: (search: RepoBrowserSearch) => { to: string; params?: Record<string, string>; search: RepoBrowserSearch };
}) {
  const navigate = useNavigate();
  const [q, setQ] = useState(search.q);
  useEffect(() => setQ(search.q), [search.q]);
  const go = (next: Partial<RepoBrowserSearch>) => navigate(linkTo({ ...search, page: 1, ...next }) as never);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    go({ q: q.trim() });
  };
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface" aria-labelledby="repos-heading">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
        <h2 id="repos-heading" className="text-[15px] font-semibold">
          {title}
        </h2>
        <span className="text-muted-foreground">{data.total}</span>
        <search className="ml-auto flex min-w-48 flex-1 basis-full sm:basis-auto sm:max-w-xs">
          <form onSubmit={submit} className="flex min-w-0 flex-1 items-center gap-2">
            <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-border px-2.5 text-muted-foreground focus-within:ring-2 focus-within:ring-ring">
              <Search aria-hidden="true" className="size-3.5" />
              <input
                type="search"
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder={m.repos_search_placeholder()}
                aria-label={m.repos_search_placeholder()}
                className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
              />
            </label>
          </form>
        </search>
        <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
          {m.sort_label()}
          <select
            value={search.sort}
            onChange={(event) => go({ sort: event.target.value as RepoSort })}
            className="h-8 rounded-md border border-border bg-surface px-2 text-foreground"
          >
            {(Object.keys(SORT_LABELS) as RepoSort[]).map((sort) => (
              <option key={sort} value={sort}>
                {SORT_LABELS[sort]()}
              </option>
            ))}
          </select>
        </label>
      </div>
      {data.limited ? (
        <p
          role="status"
          className="flex items-center gap-2 border-b border-border bg-warning px-4 py-2.5 text-warning-foreground"
        >
          <Hourglass aria-hidden="true" className="size-4 shrink-0" />
          {m.repos_limited()}
        </p>
      ) : null}
      {data.limited && data.items.length === 0 ? null : <RepoList repos={data.items} showOwner={showOwner} />}
      <div className="px-4 pb-3">
        <Pagination
          page={data.page}
          total={data.total}
          limit={data.limit}
          link={(page) => linkTo({ ...search, page }) as never}
        />
      </div>
    </section>
  );
}

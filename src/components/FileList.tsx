import { Link } from "@tanstack/react-router";
import { File, FileSymlink, Folder, FolderGit2, FolderOpen } from "lucide-react";
import { formatBytes } from "~/lib/format.ts";
import { joinSplat, parentPath } from "~/lib/paths.ts";
import type { Entry } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { EmptyState } from "./EmptyState.tsx";
import { RelativeTime } from "./RelativeTime.tsx";
import { VirtualList } from "./VirtualList.tsx";

const ROW = "flex h-10 items-center gap-3 border-b border-border-subtle px-4 hover:bg-muted/60";

function EntryIcon({ type }: { type: Entry["type"] }) {
  const className = "size-4 shrink-0";
  if (type === "dir") return <Folder aria-hidden="true" className={`${className} text-accent`} />;
  if (type === "submodule") return <FolderGit2 aria-hidden="true" className={`${className} text-accent`} />;
  if (type === "symlink") return <FileSymlink aria-hidden="true" className={`${className} text-muted-foreground`} />;
  return <File aria-hidden="true" className={`${className} text-muted-foreground`} />;
}

/**
 * Inhalt eines Ordners: Ordner zuerst, dann Dateien, jeweils mit Größe und Zeit des letzten Commits. Große Ordner
 * werden virtualisiert (VirtualList).
 */
export function FileList({
  owner,
  repo,
  gitRef,
  path,
  entries,
}: {
  owner: string;
  repo: string;
  gitRef: string;
  path: string;
  entries: Entry[];
}) {
  const locale = getLocale();
  if (entries.length === 0) return <EmptyState icon={<FolderOpen aria-hidden="true" />} title={m.folder_empty()} />;
  return (
    <div>
      {path ? (
        <Link
          to="/$owner/$repo/tree/$"
          params={{ owner, repo, _splat: joinSplat(gitRef, parentPath(path)) }}
          className={`${ROW} text-muted-foreground`}
          aria-label={m.folder_up()}
        >
          <FolderOpen aria-hidden="true" className="size-4" />
          ..
        </Link>
      ) : null}
      <VirtualList
        items={entries}
        estimateSize={40}
        getKey={(entry) => entry.path}
        render={(entry) => (
          <Link
            to={entry.type === "dir" ? "/$owner/$repo/tree/$" : "/$owner/$repo/blob/$"}
            params={{ owner, repo, _splat: joinSplat(gitRef, entry.path) }}
            className={ROW}
          >
            <EntryIcon type={entry.type} />
            <span className="min-w-0 flex-1 truncate font-mono text-[13px]">{entry.name}</span>
            <span className="hidden w-20 text-right text-[13px] text-muted-foreground sm:block">
              {entry.type === "file" ? formatBytes(entry.size, locale) : ""}
            </span>
            <span className="w-28 whitespace-nowrap text-right text-[13px] text-muted-foreground">
              {entry.lastCommitWhen ? <RelativeTime iso={entry.lastCommitWhen} /> : null}
            </span>
          </Link>
        )}
      />
    </div>
  );
}

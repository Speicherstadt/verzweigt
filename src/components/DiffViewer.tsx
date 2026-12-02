import { DiffModeEnum, DiffView } from "@git-diff-view/react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, FileWarning } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "~/lib/cn.ts";
import { collapsedByDefault } from "~/lib/diff.ts";
import { joinSplat } from "~/lib/paths.ts";
import type { DiffFile } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { useDark } from "./use-dark.ts";
import { VirtualList } from "./VirtualList.tsx";

export type DiffMode = "split" | "unified";

const STATUS_STYLE: Record<DiffFile["status"], string> = {
  added: "bg-added text-added-foreground",
  deleted: "bg-deleted text-deleted-foreground",
  modified: "bg-muted text-muted-foreground",
  renamed: "bg-warning text-warning-foreground",
};

const STATUS_LABEL: Record<DiffFile["status"], () => string> = {
  added: m.diff_added,
  deleted: m.diff_deleted,
  modified: m.diff_modified,
  renamed: m.diff_renamed,
};

/**
 * Alle Dateien eines Commits. Die Liste der Dateien ist virtualisiert; große Dateien sind eingeklappt und werden erst
 * beim Aufklappen gezeichnet (collapsedByDefault). Ohne Syntax-Highlighting im Diff, damit kein Highlighter ins
 * Browser-Bundle kommt (CLAUDE.md, Abweichungen).
 */
export function DiffViewer({
  owner,
  repo,
  sha,
  files,
  mode,
}: {
  owner: string;
  repo: string;
  sha: string;
  files: DiffFile[];
  mode: DiffMode;
}) {
  return (
    <VirtualList
      as="div"
      threshold={20}
      items={files}
      estimateSize={120}
      getKey={(file) => `${file.oldName}→${file.newName}`}
      render={(file, index) => (
        <div className="pb-4">
          <FileDiff
            owner={owner}
            repo={repo}
            sha={sha}
            file={file}
            mode={mode}
            initiallyOpen={!collapsedByDefault(file, index, files.length)}
          />
        </div>
      )}
    />
  );
}

function FileDiff({
  owner,
  repo,
  sha,
  file,
  mode,
  initiallyOpen,
}: {
  owner: string;
  repo: string;
  sha: string;
  file: DiffFile;
  mode: DiffMode;
  initiallyOpen: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const dark = useDark();
  const name = file.status === "renamed" ? `${file.oldName} → ${file.newName}` : file.newName || file.oldName;
  const id = `diff-${file.newName || file.oldName}`;
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface" aria-label={name}>
      <div className="flex items-center gap-3 border-b border-border bg-muted/50 px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={id}
          aria-label={open ? m.diff_collapse() : m.diff_expand()}
          className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {open ? (
            <ChevronDown aria-hidden="true" className="size-4" />
          ) : (
            <ChevronRight aria-hidden="true" className="size-4" />
          )}
        </button>
        <span className={cn("rounded px-1.5 py-0.5 text-[11px] font-medium", STATUS_STYLE[file.status])}>
          {STATUS_LABEL[file.status]()}
        </span>
        {file.status === "deleted" ? (
          <span className="min-w-0 flex-1 truncate font-mono text-[13px]">{name}</span>
        ) : (
          <Link
            to="/$owner/$repo/blob/$"
            params={{ owner, repo, _splat: joinSplat(sha, file.newName) }}
            className="min-w-0 flex-1 truncate font-mono text-[13px] hover:underline"
          >
            {name}
          </Link>
        )}
        <span className="font-mono text-xs">
          <span className="text-added-foreground">+{file.additions}</span>{" "}
          <span className="text-deleted-foreground">−{file.deletions}</span>
        </span>
      </div>
      <div id={id} hidden={!open}>
        {open ? <FileDiffBody file={file} mode={mode} dark={dark} /> : null}
      </div>
    </section>
  );
}

function FileDiffBody({ file, mode, dark }: { file: DiffFile; mode: DiffMode; dark: boolean }) {
  if (file.binary || !file.patch) {
    return (
      <p className="flex items-center gap-2 px-4 py-6 text-muted-foreground">
        <FileWarning aria-hidden="true" className="size-4" />
        {file.binary ? m.diff_binary() : m.diff_too_large()}
      </p>
    );
  }
  return (
    <ScrollableByKeyboard label={file.newName || file.oldName}>
      <DiffView
        data={{ oldFile: { fileName: file.oldName }, newFile: { fileName: file.newName }, hunks: [file.patch] }}
        diffViewMode={mode === "split" ? DiffModeEnum.Split : DiffModeEnum.Unified}
        diffViewTheme={dark ? "dark" : "light"}
        diffViewHighlight={false}
        diffViewWrap={false}
        diffViewFontSize={12.5}
      />
    </ScrollableByKeyboard>
  );
}

/**
 * Die Bibliothek scrollt breite Diffs in eigenen Containern, die die Tastatur nicht erreicht (axe
 * scrollable-region-focusable, etwa auf dem Telefon); sie bekommen tabindex und einen Namen.
 */
function ScrollableByKeyboard({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const mark = () => {
      for (const element of root.querySelectorAll<HTMLElement>(".diff-table-scroll-container:not([tabindex])")) {
        element.tabIndex = 0;
        element.setAttribute("role", "region");
        element.setAttribute("aria-label", label);
      }
    };
    mark();
    // Die Ansicht baut ihre Container bei Modus, Theme und Messung neu
    const observer = new MutationObserver(mark);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [label]);
  return <div ref={ref}>{children}</div>;
}

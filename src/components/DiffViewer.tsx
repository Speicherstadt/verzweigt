import { DiffModeEnum, DiffView, type DiffViewProps } from "@git-diff-view/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, FileWarning } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "~/lib/cn.ts";
import { collapsedByDefault } from "~/lib/diff.ts";
import { CHUNK_LINES, patchHead } from "~/lib/patch.ts";
import { joinSplat } from "~/lib/paths.ts";
import type { DiffFile } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { type DiffOrigin, filePatchQuery } from "~/queries/index.ts";
import { Badge } from "./ui/badge.tsx";
import { Button } from "./ui/button.tsx";
import { useDark } from "./use-dark.ts";
import { VirtualList } from "./VirtualList.tsx";

export type DiffMode = "split" | "unified";

/** Was eine Seite je Datei an den Diff hängt: Zeilen unter Zeilen (Kommentare) und ein Formular an einer Zeile */
export type DiffAnnotations<T> = Pick<
  DiffViewProps<T>,
  "extendData" | "renderExtendLine" | "diffViewAddWidget" | "renderWidgetLine"
>;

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
 * Alle Dateien eines Commits oder Pull Requests. Die Liste der Dateien ist virtualisiert; schwere Dateien sind
 * eingeklappt, ihr Patch kommt erst beim Aufklappen (DiffFile.deferred), und eine Datei zeichnet ihre Zeilen in
 * Stücken (patchHead). Ohne Syntax-Highlighting im Diff, damit kein Highlighter ins Browser-Bundle kommt (CLAUDE.md,
 * Abweichungen).
 */
export function DiffViewer<T>({
  origin,
  files,
  mode,
  annotate,
}: {
  origin: DiffOrigin;
  files: DiffFile[];
  mode: DiffMode;
  /** Bekommt die Datei mit ihrem Patch, auch einem nachgeladenen */
  annotate?: (file: DiffFile) => DiffAnnotations<T>;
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
            origin={origin}
            file={file}
            mode={mode}
            initiallyOpen={!collapsedByDefault(file, index, files.length)}
            annotate={annotate}
          />
        </div>
      )}
    />
  );
}

function FileDiff<T>({
  origin,
  file,
  mode,
  initiallyOpen,
  annotate,
}: {
  origin: DiffOrigin;
  file: DiffFile;
  mode: DiffMode;
  initiallyOpen: boolean;
  annotate?: (file: DiffFile) => DiffAnnotations<T>;
}) {
  const [open, setOpen] = useState(initiallyOpen);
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
            params={{ owner: origin.owner, repo: origin.repo, _splat: joinSplat(origin.sha, file.newName) }}
            className="min-w-0 flex-1 truncate font-mono text-[13px] hover:underline"
          >
            {name}
          </Link>
        )}
        {file.generated ? <Badge>{m.diff_generated()}</Badge> : null}
        {file.additions !== null && file.deletions !== null ? (
          <span className="font-mono text-xs">
            <span className="text-added-foreground">+{file.additions}</span>{" "}
            <span className="text-deleted-foreground">−{file.deletions}</span>
          </span>
        ) : null}
      </div>
      <div id={id} hidden={!open}>
        {open ? (
          file.deferred ? (
            <DeferredBody origin={origin} file={file} mode={mode} annotate={annotate} />
          ) : (
            <FileDiffBody file={file} mode={mode} annotations={annotate?.(file)} />
          )
        ) : null}
      </div>
    </section>
  );
}

/** Holt den Patch einer schweren Datei beim ersten Aufklappen; danach bleibt er im Cache */
function DeferredBody<T>({
  origin,
  file,
  mode,
  annotate,
}: {
  origin: DiffOrigin;
  file: DiffFile;
  mode: DiffMode;
  annotate?: (file: DiffFile) => DiffAnnotations<T>;
}) {
  const patch = useQuery(filePatchQuery(origin, file.newName));
  if (patch.isPending) return <Note status>{m.diff_loading()}</Note>;
  const loaded = patch.data?.file;
  if (!loaded) return <Note>{patch.isError ? m.diff_load_failed() : m.diff_too_large()}</Note>;
  const full = { ...file, ...loaded };
  return <FileDiffBody file={full} mode={mode} annotations={annotate?.(full)} />;
}

/** Statt der Zeilen ein Hinweis; beim Laden als Status, den Screenreader ansagen */
function Note({ status, children }: { status?: boolean; children: ReactNode }) {
  return (
    <p role={status ? "status" : undefined} className="flex items-center gap-2 px-4 py-6 text-muted-foreground">
      <FileWarning aria-hidden="true" className="size-4" />
      {children}
    </p>
  );
}

function FileDiffBody<T>({
  file,
  mode,
  annotations,
}: {
  file: DiffFile;
  mode: DiffMode;
  annotations?: DiffAnnotations<T>;
}) {
  const dark = useDark();
  const [limit, setLimit] = useState(CHUNK_LINES);
  const head = useMemo(() => patchHead(file.patch, limit), [file.patch, limit]);
  if (file.binary || !file.patch) return <Note>{file.binary ? m.diff_binary() : m.diff_too_large()}</Note>;
  const format = new Intl.NumberFormat(getLocale());
  return (
    <>
      <ScrollableByKeyboard label={file.newName || file.oldName}>
        <DiffView
          data={{ oldFile: { fileName: file.oldName }, newFile: { fileName: file.newName }, hunks: [head.patch] }}
          diffViewMode={mode === "split" ? DiffModeEnum.Split : DiffModeEnum.Unified}
          diffViewTheme={dark ? "dark" : "light"}
          diffViewHighlight={false}
          diffViewWrap={false}
          diffViewFontSize={12.5}
          {...annotations}
        />
      </ScrollableByKeyboard>
      {head.shown < head.total ? (
        <div className="flex flex-wrap items-center gap-3 border-t border-border px-3 py-2">
          <Button variant="outline" size="sm" onClick={() => setLimit(limit + CHUNK_LINES)}>
            {m.diff_show_more()}
          </Button>
          <span className="text-xs text-muted-foreground">
            {m.diff_lines_shown({ shown: format.format(head.shown), total: format.format(head.total) })}
          </span>
        </div>
      ) : null}
    </>
  );
}

/**
 * Die Bibliothek scrollt breite Diffs in eigenen Containern, die die Tastatur nicht erreicht (axe
 * scrollable-region-focusable, etwa auf dem Telefon); sie bekommen tabindex und einen Namen. Ihr Knopf für
 * Zeilenkommentare reagiert nur auf mousedown und hat keinen Namen: Er bekommt einen, und ein Klick per Tastatur
 * (Enter, Leertaste; detail 0) wird als mousedown weitergereicht.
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
      for (const button of root.querySelectorAll<HTMLButtonElement>(".diff-add-widget:not([aria-label])")) {
        button.type = "button";
        button.setAttribute("aria-label", m.review_comment_line());
      }
    };
    const keyboardClick = (event: MouseEvent) => {
      const button = (event.target as HTMLElement).closest(".diff-add-widget");
      if (button && event.detail === 0) button.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    };
    mark();
    // Die Ansicht baut ihre Container bei Modus, Theme und Messung neu
    const observer = new MutationObserver(mark);
    observer.observe(root, { childList: true, subtree: true });
    root.addEventListener("click", keyboardClick);
    return () => {
      observer.disconnect();
      root.removeEventListener("click", keyboardClick);
    };
  }, [label]);
  return <div ref={ref}>{children}</div>;
}

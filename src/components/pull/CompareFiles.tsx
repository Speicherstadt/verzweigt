import { Link } from "@tanstack/react-router";
import { cn } from "~/lib/cn.ts";
import type { ComparedFile } from "~/lib/compare.ts";
import { joinSplat } from "~/lib/paths.ts";
import { m } from "~/paraglide/messages.js";
import { STATUS_LABEL, STATUS_STYLE } from "../diff-status.ts";

/**
 * Geänderte Dateien eines Vergleichs, ohne Zeilen: Die API von Forgejo 17 liefert für einen Vergleich keinen Patch
 * (src/server/compare.ts). Den Diff zeigt der Pull Request, sobald er angelegt ist.
 */
export function CompareFiles({
  owner,
  repo,
  head,
  files,
}: {
  owner: string;
  repo: string;
  head: string;
  files: ComparedFile[];
}) {
  return (
    <section aria-labelledby="compare-files" className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border bg-muted/50 px-4 py-2.5">
        <h3 id="compare-files" className="font-medium">
          {m.compare_files({ count: files.length })}
        </h3>
        <p className="text-[13px] text-muted-foreground">{m.compare_files_hint()}</p>
      </div>
      <ul className="divide-y divide-border-subtle">
        {files.map((file) => (
          <li key={file.path} className="flex items-center gap-3 px-4 py-2">
            <span className={cn("rounded px-1.5 py-0.5 text-[11px] font-medium", STATUS_STYLE[file.status])}>
              {STATUS_LABEL[file.status]()}
            </span>
            {file.status === "deleted" ? (
              <span className="min-w-0 flex-1 truncate font-mono text-[13px]">{file.path}</span>
            ) : (
              <Link
                to="/$owner/$repo/blob/$"
                params={{ owner, repo, _splat: joinSplat(head, file.path) }}
                className="min-w-0 flex-1 truncate font-mono text-[13px] hover:underline"
              >
                {file.path}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

import { Link } from "@tanstack/react-router";
import { Columns2, Rows3, TriangleAlert } from "lucide-react";
import { buttonVariants } from "~/components/ui/button.tsx";
import { cn } from "~/lib/cn.ts";
import type { DiffStats } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import type { DiffMode } from "./DiffViewer.tsx";

/** Kopf eines Diffs in der Commit-Ansicht und bei den Dateien eines Pull Requests: Zahlen und Darstellung */

export function DiffSummary({ stats }: { stats: DiffStats }) {
  return (
    <p className="text-muted-foreground">
      {m.diff_summary({ files: stats.files })}{" "}
      <span className="font-mono text-added-foreground">+{stats.additions}</span>{" "}
      <span className="font-mono text-deleted-foreground">−{stats.deletions}</span>
    </p>
  );
}

/** Diff einspaltig oder nebeneinander; die Wahl steht in der Adresse */
export function DiffViewSwitch({ view }: { view: DiffMode }) {
  return (
    <fieldset className="ml-auto flex rounded-md border border-border p-0.5">
      <legend className="sr-only">{m.diff_view()}</legend>
      {(["unified", "split"] as const).map((mode) => (
        <Link
          key={mode}
          to="."
          search={{ view: mode }}
          replace
          aria-current={view === mode ? "true" : undefined}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "h-7",
            view === mode ? "bg-muted text-foreground" : "text-muted-foreground",
          )}
        >
          {mode === "split" ? <Columns2 aria-hidden="true" /> : <Rows3 aria-hidden="true" />}
          {mode === "split" ? m.diff_split() : m.diff_unified()}
        </Link>
      ))}
    </fieldset>
  );
}

/** Über 8 MB: nur die Liste der Dateien, vielleicht nicht alle */
export function DiffTruncated({ truncated, omitted }: { truncated: boolean; omitted: number }) {
  if (!truncated) return null;
  return (
    <div className="flex items-start gap-2 rounded-lg bg-warning px-4 py-3 text-warning-foreground">
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <p>
        {m.diff_truncated()}
        {omitted > 0 ? ` ${m.diff_omitted({ count: omitted })}` : null}
      </p>
    </div>
  );
}

import { Link } from "@tanstack/react-router";
import { GitBranch } from "lucide-react";
import type { BranchRow } from "~/lib/branch-types.ts";
import { compareSplat } from "~/lib/compare.ts";
import { m } from "~/paraglide/messages.js";
import { deleteBranch } from "~/server/fns/branches.ts";
import { EmptyState } from "../EmptyState.tsx";
import { RelativeTime } from "../RelativeTime.tsx";
import { ConfirmButton } from "../settings/SettingsPanel.tsx";
import { Badge } from "../ui/badge.tsx";
import { buttonVariants } from "../ui/button.tsx";
import { useBranchAction } from "./use-branch-action.ts";

type RepoKey = { owner: string; repo: string };

/**
 * Die Branches einer Seite mit ihrem letzten Commit und „Vergleichen“ mit dem Standard-Branch (zum neuen Pull
 * Request). Löschen bietet sie an, wer schreiben darf, außer für den
 * Standard-Branch und geschützte Branches: Die lehnt Forgejo ab (DeleteBranch in routers/api/v1/repo/branch.go).
 */
export function BranchList({
  repoKey,
  rows,
  canWrite,
  defaultBranch,
}: {
  repoKey: RepoKey;
  rows: BranchRow[];
  canWrite: boolean;
  /** Basis für „Vergleichen“ je Branch */
  defaultBranch: string;
}) {
  const remove = useBranchAction(repoKey, (name: string) => deleteBranch({ data: { ...repoKey, name } }));
  if (rows.length === 0) return <EmptyState icon={<GitBranch aria-hidden="true" />} title={m.branches_empty()} />;
  return (
    <>
      <ul aria-label={m.branches_list()} className="divide-y divide-border-subtle">
        {rows.map((row) => (
          <li key={row.name} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2">
                <Link
                  to="/$owner/$repo/tree/$"
                  params={{ ...repoKey, _splat: row.name }}
                  className="truncate font-mono text-[13px] font-medium hover:underline"
                >
                  {row.name}
                </Link>
                {row.isDefault ? <Badge variant="accent">{m.branch_default()}</Badge> : null}
                {row.protected ? <Badge>{m.branch_protected()}</Badge> : null}
              </span>
              <span className="truncate text-[13px] text-muted-foreground">
                {row.message}
                {row.author ? ` · ${m.branch_last_commit({ author: row.author })}` : ""}
                {row.date ? (
                  <>
                    {" · "}
                    <RelativeTime iso={row.date} />
                  </>
                ) : null}
              </span>
            </span>
            {!row.isDefault ? (
              <Link
                to="/$owner/$repo/compare/$"
                params={{ ...repoKey, _splat: compareSplat(defaultBranch, row.name) }}
                aria-label={m.branch_compare_named({ name: row.name })}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {m.branch_compare()}
              </Link>
            ) : null}
            {canWrite && !row.isDefault && !row.protected ? (
              <ConfirmButton
                title={m.branch_delete_title({ name: row.name })}
                text={m.branch_delete_text()}
                confirmLabel={m.branch_delete()}
                aria-label={m.branch_delete_named({ name: row.name })}
                disabled={remove.mutation.isPending}
                onConfirm={() => remove.mutation.mutate(row.name)}
              >
                {m.branch_delete()}
              </ConfirmButton>
            ) : null}
          </li>
        ))}
      </ul>
      {remove.error ? (
        <p role="alert" className="border-t border-border px-4 py-2.5 text-deleted-foreground">
          {remove.error}
        </p>
      ) : null}
    </>
  );
}

import { Link } from "@tanstack/react-router";
import { Tag } from "lucide-react";
import { useState } from "react";
import { type LabelScope, labelScopeKey, type ManagedLabel } from "~/lib/labels.ts";
import { m } from "~/paraglide/messages.js";
import { deleteLabel } from "~/server/fns/labels.ts";
import { EmptyState } from "../EmptyState.tsx";
import { LabelBadge } from "../IssueBits.tsx";
import { ConfirmButton, SettingsPanel } from "../settings/SettingsPanel.tsx";
import { useScopedAction } from "../settings/use-settings-action.ts";
import { Badge } from "../ui/badge.tsx";
import { Button } from "../ui/button.tsx";
import { LabelForm } from "./LabelForm.tsx";

/**
 * Labels eines Repos oder einer Organisation: Liste, mit `canWrite` auch anlegen, bearbeiten (in der Zeile) und löschen
 * nach Rückfrage. Am Repo führt ein Label zu den Issues damit; Labels der Organisation gelten in all ihren Repos.
 */
export function Labels({ scope, labels, canWrite }: { scope: LabelScope; labels: ManagedLabel[]; canWrite: boolean }) {
  // 0 legt ein neues an, sonst die ID des Labels, das gerade bearbeitet wird
  const [editing, setEditing] = useState<number | null>(null);
  const remove = useScopedAction([labelScopeKey(scope)], (id: number) => deleteLabel({ data: { scope, id } }));
  const adding = editing === 0;
  return (
    <SettingsPanel
      title={m.labels_title()}
      description={scope.kind === "org" ? m.labels_text_org() : undefined}
      actions={
        canWrite && !adding ? (
          <Button size="sm" onClick={() => setEditing(0)}>
            {m.labels_new()}
          </Button>
        ) : null
      }
    >
      {adding ? (
        <div className="border-b border-border">
          <LabelForm scope={scope} label={null} onClose={() => setEditing(null)} />
        </div>
      ) : null}
      {labels.length === 0 && !adding ? (
        <EmptyState icon={<Tag />} title={m.labels_empty()} />
      ) : (
        <ul aria-label={m.labels_title()} className="divide-y divide-border">
          {labels.map((label) =>
            editing === label.id ? (
              <li key={label.id}>
                <LabelForm scope={scope} label={label} onClose={() => setEditing(null)} />
              </li>
            ) : (
              <li key={label.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    {scope.kind === "repo" ? (
                      <Link
                        to="/$owner/$repo/issues"
                        params={{ owner: scope.owner, repo: scope.repo }}
                        search={{ label: label.name, state: "open", q: "", milestone: "", page: 1 }}
                        aria-label={m.labels_issues_named({ name: label.name })}
                        className="max-w-full rounded-full"
                      >
                        <LabelBadge label={label} />
                      </Link>
                    ) : (
                      <LabelBadge label={label} />
                    )}
                    {label.exclusive ? <Badge>{m.labels_exclusive_short()}</Badge> : null}
                    {label.archived ? <Badge variant="warning">{m.labels_archived_short()}</Badge> : null}
                  </span>
                  {label.description ? <span className="text-muted-foreground">{label.description}</span> : null}
                </span>
                {canWrite ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={m.settings_edit_named({ name: label.name })}
                      onClick={() => setEditing(label.id)}
                    >
                      {m.settings_edit()}
                    </Button>
                    <ConfirmButton
                      title={m.labels_delete_title({ name: label.name })}
                      text={m.labels_delete_text()}
                      confirmLabel={m.settings_delete()}
                      aria-label={m.settings_delete_named({ name: label.name })}
                      disabled={remove.mutation.isPending}
                      onConfirm={() => remove.mutation.mutate(label.id)}
                    >
                      {m.settings_delete()}
                    </ConfirmButton>
                  </>
                ) : null}
              </li>
            ),
          )}
        </ul>
      )}
      {remove.error ? (
        <p role="alert" className="border-t border-border px-4 py-2.5 text-deleted-foreground">
          {remove.error}
        </p>
      ) : null}
    </SettingsPanel>
  );
}

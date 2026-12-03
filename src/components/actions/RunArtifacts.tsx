import { Download, Package, Trash2 } from "lucide-react";
import { useId } from "react";
import type { ActionArtifact, ActionRunPage } from "~/lib/action-types.ts";
import { formatBytes } from "~/lib/format.ts";
import { m } from "~/paraglide/messages.js";
import { getLocale } from "~/paraglide/runtime.js";
import { deleteArtifact } from "~/server/fns/action-actions.ts";
import { RelativeTime } from "../RelativeTime.tsx";
import { ConfirmButton } from "../settings/SettingsPanel.tsx";
import { Badge } from "../ui/badge.tsx";
import { useRunAction } from "./use-run-action.ts";

/** Download über Verzweigt (src/server/artifacts.ts), nie direkt bei Forgejo */
export const artifactHref = (owner: string, repo: string, id: number) =>
  `/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/artifacts/${id}`;

function ArtifactRow({
  owner,
  repo,
  artifact,
  canDelete,
  onDelete,
  deleting,
}: {
  owner: string;
  repo: string;
  artifact: ActionArtifact;
  canDelete: boolean;
  onDelete: () => void;
  deleting: boolean;
}) {
  return (
    <li className="flex items-start gap-2 px-2.5 py-2">
      <Package aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {artifact.expired ? (
          <span className="truncate text-muted-foreground">{artifact.name}</span>
        ) : (
          <a
            href={artifactHref(owner, repo, artifact.id)}
            download
            className="flex min-w-0 items-center gap-1.5 font-medium hover:underline"
          >
            <span className="truncate">{artifact.name}</span>
            <Download aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
          </a>
        )}
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
          <span className="tabular-nums">{formatBytes(artifact.size, getLocale())}</span>
          {artifact.expired ? (
            <Badge>{m.actions_artifact_expired()}</Badge>
          ) : artifact.expiresAt ? (
            <span>
              {m.actions_artifact_expires()} <RelativeTime iso={artifact.expiresAt} />
            </span>
          ) : null}
        </span>
      </div>
      {canDelete ? (
        <ConfirmButton
          title={m.actions_artifact_delete_title({ name: artifact.name })}
          text={m.actions_artifact_delete_text()}
          confirmLabel={m.actions_artifact_delete()}
          aria-label={m.actions_artifact_delete_named({ name: artifact.name })}
          size="icon-sm"
          disabled={deleting}
          onConfirm={onDelete}
        >
          <Trash2 aria-hidden="true" />
        </ConfirmButton>
      ) : null}
    </li>
  );
}

/**
 * Artefakte eines Laufs unter den Jobs, wie in Forgejo: laden, solange sie nicht abgelaufen sind; löschen mit
 * Schreibrecht (reqRepoWriter(unit.TypeActions) in routers/api/v1/api.go). Ohne Artefakte bleibt der Platz leer.
 */
export function RunArtifacts({ owner, repo, page }: { owner: string; repo: string; page: ActionRunPage }) {
  const headingId = useId();
  const remove = useRunAction(
    { owner, repo, number: page.run.number },
    (artifactId: number) => deleteArtifact({ data: { owner, repo, artifactId } }),
    { not_found: m.actions_artifact_gone },
  );
  if (page.artifacts.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-xl border border-border bg-surface">
      <h3 id={headingId} className="border-b border-border px-4 py-2.5 font-medium">
        {m.actions_artifacts()}
      </h3>
      <ul className="flex flex-col p-1.5">
        {page.artifacts.map((artifact) => (
          <ArtifactRow
            key={artifact.id}
            owner={owner}
            repo={repo}
            artifact={artifact}
            canDelete={page.canWrite}
            deleting={remove.mutation.isPending}
            onDelete={() => remove.mutation.mutate(artifact.id)}
          />
        ))}
      </ul>
      {remove.error ? (
        <p role="alert" className="border-t border-border px-4 py-2.5 text-deleted-foreground">
          {remove.error}
        </p>
      ) : null}
    </section>
  );
}

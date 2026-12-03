import { Tag } from "lucide-react";
import { useState } from "react";
import type { ReleaseDetail, ReleaseInput } from "~/lib/release-types.ts";
import { m } from "~/paraglide/messages.js";
import { editRelease } from "~/server/fns/releases.ts";
import { Badge } from "../ui/badge.tsx";
import { Button } from "../ui/button.tsx";
import { ReleaseFields } from "./ReleaseFields.tsx";
import { RELEASE_FAILURE_TEXT, useReleaseAction } from "./use-release-action.ts";

type RepoKey = { owner: string; repo: string };

/**
 * Titel, Notizen und Vorabversion eines Releases ändern, einen Entwurf veröffentlichen (PATCH …/releases/{id},
 * EditRelease in routers/api/v1/repo/release.go). Tag und Ziel zeigt das Formular nur an, wie das von Forgejo.
 */
export function EditReleaseForm({ repoKey, release }: { repoKey: RepoKey; release: ReleaseDetail }) {
  const [input, setInput] = useState<ReleaseInput>({
    name: release.name,
    body: release.body,
    draft: release.draft,
    prerelease: release.prerelease,
  });
  const save = useReleaseAction(
    repoKey,
    (draft: boolean) => editRelease({ data: { ...repoKey, id: release.id, ...input, draft } }),
    RELEASE_FAILURE_TEXT,
  );
  const saved = save.mutation.data?.ok && !save.mutation.isPending;
  const submit = (draft: boolean) => {
    if (input.name.trim() !== "" && !save.mutation.isPending) save.mutation.mutate(draft);
  };
  return (
    <form
      aria-label={m.release_edit()}
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit(release.draft);
      }}
    >
      <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
        <Tag aria-hidden="true" className="size-3.5" />
        <span className="font-mono text-[13px] text-foreground">{release.tag}</span>
        {release.target ? <span className="font-mono text-[13px]">@ {release.target}</span> : null}
        {release.draft ? <Badge>{m.release_draft()}</Badge> : null}
      </p>
      <ReleaseFields
        repoKey={repoKey}
        value={input}
        onChange={setInput}
        titleRequired
        onSubmitShortcut={() => submit(release.draft)}
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        {save.error ? (
          <p role="alert" className="mr-auto text-deleted-foreground">
            {save.error}
          </p>
        ) : saved ? (
          <p role="status" className="mr-auto text-muted-foreground">
            {m.release_saved()}
          </p>
        ) : null}
        {release.draft ? (
          <>
            <Button type="submit" variant="outline" disabled={save.mutation.isPending || input.name.trim() === ""}>
              {m.release_save_draft()}
            </Button>
            <Button disabled={save.mutation.isPending || input.name.trim() === ""} onClick={() => submit(false)}>
              {m.release_publish()}
            </Button>
          </>
        ) : (
          <Button type="submit" disabled={save.mutation.isPending || input.name.trim() === ""}>
            {m.release_save()}
          </Button>
        )}
      </div>
    </form>
  );
}

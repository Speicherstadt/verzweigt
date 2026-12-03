import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useId, useState } from "react";
import { isValidTagName, type ReleaseFailure, type ReleaseInput } from "~/lib/release-types.ts";
import { m } from "~/paraglide/messages.js";
import { refsQuery } from "~/queries/index.ts";
import { createRelease } from "~/server/fns/releases.ts";
import { useDraftGuard } from "../issue/use-draft-guard.ts";
import { mutationErrorText } from "../mutation-error.ts";
import { Button } from "../ui/button.tsx";
import { TextField } from "../ui/field.tsx";
import { ReleaseFields } from "./ReleaseFields.tsx";
import { invalidateReleases, RELEASE_FAILURE_TEXT } from "./use-release-action.ts";

type RepoKey = { owner: string; repo: string };

/**
 * Neues Release an einem vorhandenen oder neuen Tag (POST …/releases, CreateRelease in routers/api/v1/repo/release.go).
 * Ein vorhandener Tag bleibt, wo er ist, das Ziel zählt dann nicht; ein neuer entsteht am Ziel, bei einem Entwurf erst
 * beim Veröffentlichen. Danach weiter zur Seite „Bearbeiten“, wo die Anhänge hochgeladen werden: Anhänge brauchen
 * ein Release, an das sie gehören (POST …/releases/{id}/assets).
 */
export function NewReleaseForm({ repoKey, defaultBranch }: { repoKey: RepoKey; defaultBranch: string }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const listId = useId();
  const { data: refs } = useSuspenseQuery(refsQuery(repoKey));
  const [tag, setTag] = useState("");
  const [target, setTarget] = useState(defaultBranch);
  const [input, setInput] = useState<ReleaseInput>({ name: "", body: "", draft: false, prerelease: false });
  const [failure, setFailure] = useState<ReleaseFailure | null>(null);
  const guard = useDraftGuard(tag.trim() !== "" || input.name.trim() !== "" || input.body.trim() !== "");
  const trimmed = tag.trim();
  const existing = refs.tags.includes(trimmed);
  const tagError = trimmed !== "" && !isValidTagName(trimmed) ? m.release_failed_tag_invalid() : null;
  const create = useMutation({
    mutationFn: (draft: boolean) =>
      createRelease({ data: { ...repoKey, ...input, draft, tag: trimmed, target: existing ? "" : target } }),
    onSuccess: async (result) => {
      if (!result.ok) {
        setFailure(result.reason);
        return;
      }
      guard.release();
      await invalidateReleases(client, repoKey);
      return navigate({
        to: "/$owner/$repo/releases/$release/edit",
        params: { ...repoKey, release: String(result.id) },
        search: { created: true },
      });
    },
  });
  const submit = (draft: boolean) => {
    if (trimmed === "" || tagError || create.isPending) return;
    setFailure(null);
    create.mutate(draft);
  };
  return (
    <form
      aria-label={m.release_new()}
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit(false);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label={m.release_tag()}
          hint={trimmed === "" ? m.release_tag_hint() : existing ? m.release_tag_existing() : m.release_tag_new()}
          error={tagError}
          value={tag}
          onChange={(event) => setTag(event.target.value)}
          list={`${listId}-tags`}
          required
          maxLength={255}
          autoComplete="off"
          spellCheck={false}
        />
        <TextField
          label={m.release_target()}
          hint={existing ? m.release_target_existing() : m.release_target_hint()}
          value={existing ? "" : target}
          onChange={(event) => setTarget(event.target.value)}
          list={`${listId}-branches`}
          disabled={existing}
          maxLength={255}
          autoComplete="off"
          spellCheck={false}
        />
        <datalist id={`${listId}-tags`}>
          {refs.tags.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <datalist id={`${listId}-branches`}>
          {refs.branches.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </div>
      <ReleaseFields
        repoKey={repoKey}
        value={input}
        onChange={setInput}
        titlePlaceholder={trimmed}
        onSubmitShortcut={() => submit(false)}
      />
      {failure ? (
        <p role="alert" className="text-deleted-foreground">
          {RELEASE_FAILURE_TEXT[failure]()}
        </p>
      ) : null}
      {create.isError ? (
        <p role="alert" className="text-deleted-foreground">
          {mutationErrorText(create.error)}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          disabled={trimmed === "" || Boolean(tagError) || create.isPending}
          onClick={() => submit(true)}
        >
          {m.release_save_draft()}
        </Button>
        <Button type="submit" disabled={trimmed === "" || Boolean(tagError) || create.isPending}>
          {m.release_publish()}
        </Button>
      </div>
    </form>
  );
}

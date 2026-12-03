import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useId, useState } from "react";
import type { CreatePullFailure } from "~/lib/compare.ts";
import { m } from "~/paraglide/messages.js";
import { createPull } from "~/server/fns/compare.ts";
import { useDraftGuard } from "../issue/use-draft-guard.ts";
import { invalidateIssueLists } from "../issue/use-issue-action.ts";
import { MarkdownEditor } from "../MarkdownEditor.tsx";
import { mutationErrorText } from "../mutation-error.ts";
import { Button } from "../ui/button.tsx";
import { Input } from "../ui/input.tsx";

type RepoKey = { owner: string; repo: string };

/**
 * Titel und Beschreibung eines neuen Pull Requests; danach zu seiner Seite. Labels, Personen und Reviewer setzt man
 * dort in der Seitenleiste: Reviewer kennt CreatePullRequestOption nicht (modules/structs/pull.go), und Labels und
 * Personen wie beim neuen Issue erst nach dem Anlegen zu wählen, hält beide Formulare gleich.
 */
export function NewPullForm({
  repoKey,
  base,
  head,
  suggestedTitle,
}: {
  repoKey: RepoKey;
  base: string;
  head: string;
  suggestedTitle: string;
}) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const titleId = useId();
  const [title, setTitle] = useState(suggestedTitle);
  const [body, setBody] = useState("");
  const [failure, setFailure] = useState<CreatePullFailure | null>(null);
  const guard = useDraftGuard(body.trim() !== "");
  const create = useMutation({
    mutationFn: () => createPull({ data: { ...repoKey, base, head, title, body } }),
    onSuccess: async (result) => {
      if (!result.ok) {
        setFailure(result);
        return;
      }
      guard.release();
      await Promise.all([
        invalidateIssueLists(client, repoKey.owner, repoKey.repo),
        client.invalidateQueries({ queryKey: ["branches", repoKey.owner, repoKey.repo] }),
      ]);
      return navigate({ to: "/$owner/$repo/pulls/$number", params: { ...repoKey, number: String(result.number) } });
    },
  });
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!title.trim() || create.isPending) return;
    setFailure(null);
    create.mutate();
  };
  return (
    <form
      onSubmit={submit}
      aria-labelledby={`${titleId}-heading`}
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4"
    >
      <h3 id={`${titleId}-heading`} className="font-medium">
        {m.compare_create_heading()}
      </h3>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={titleId} className="font-medium">
          {m.issue_title_label()}
        </label>
        <Input id={titleId} value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={255} />
      </div>
      <MarkdownEditor
        {...repoKey}
        value={body}
        onChange={setBody}
        label={m.issue_body_label()}
        placeholder={m.issue_body_placeholder()}
        onSubmitShortcut={submit}
      />
      {failure ? <FailureText repoKey={repoKey} failure={failure} /> : null}
      {create.isError ? (
        <p role="alert" className="text-deleted-foreground">
          {mutationErrorText(create.error)}
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={!title.trim() || create.isPending}>
          {m.compare_create()}
        </Button>
      </div>
    </form>
  );
}

function FailureText({ repoKey, failure }: { repoKey: RepoKey; failure: CreatePullFailure }) {
  if (failure.reason === "exists")
    return (
      <p role="alert" className="text-deleted-foreground">
        {m.compare_exists()}{" "}
        {failure.number ? (
          <Link
            to="/$owner/$repo/pulls/$number"
            params={{ ...repoKey, number: String(failure.number) }}
            className="font-medium underline underline-offset-4"
          >
            {m.compare_exists_link({ number: failure.number })}
          </Link>
        ) : null}
      </p>
    );
  const text = {
    no_changes: m.compare_failed_no_changes,
    not_found: m.compare_failed_not_found,
    forbidden: m.compare_failed_forbidden,
    invalid: m.compare_failed_invalid,
    unknown: m.compare_failed_unknown,
  }[failure.reason];
  return (
    <p role="alert" className="text-deleted-foreground">
      {text()}
    </p>
  );
}

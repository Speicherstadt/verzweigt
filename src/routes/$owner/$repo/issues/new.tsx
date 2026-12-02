import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useId, useState } from "react";
import { useDraftGuard } from "~/components/issue/use-draft-guard.ts";
import { invalidateIssueLists } from "~/components/issue/use-issue-action.ts";
import { MarkdownEditor } from "~/components/MarkdownEditor.tsx";
import { mutationErrorText } from "~/components/mutation-error.ts";
import { Button } from "~/components/ui/button.tsx";
import { Input } from "~/components/ui/input.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";
import { viewerQuery } from "~/queries/index.ts";
import { requireViewer } from "~/queries/require-viewer.ts";
import { createIssue } from "~/server/fns/issue-actions.ts";

export const Route = createFileRoute("/$owner/$repo/issues/new")({
  // Nur angemeldet; sonst zur Anmeldung und danach wieder hierher
  beforeLoad: ({ context, location }) => requireViewer(context.queryClient, location.href),
  head: ({ params }) => pageTitle(m.issue_new(), `${params.owner}/${params.repo}`),
  component: NewIssuePage,
});

function NewIssuePage() {
  const params = Route.useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  useSuspenseQuery(viewerQuery());
  const titleId = useId();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const guard = useDraftGuard(title.trim() !== "" || body.trim() !== "");
  const create = useMutation({
    mutationFn: () => createIssue({ data: { ...params, title, body } }),
    onSuccess: async ({ number }) => {
      guard.release();
      await invalidateIssueLists(client, params.owner, params.repo);
      return navigate({ to: "/$owner/$repo/issues/$number", params: { ...params, number: String(number) } });
    },
  });
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (title.trim() && !create.isPending) create.mutate();
  };
  return (
    <div className="flex max-w-4xl flex-col gap-5 px-6 pt-6 pb-12 md:px-9">
      <h2 className="text-lg font-semibold">{m.issue_new()}</h2>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={titleId} className="font-medium">
            {m.issue_title_label()}
          </label>
          <Input
            id={titleId}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={255}
            autoFocus
          />
        </div>
        <MarkdownEditor
          {...params}
          value={body}
          onChange={setBody}
          label={m.issue_body_label()}
          placeholder={m.issue_body_placeholder()}
          onSubmitShortcut={submit}
        />
        {create.isError ? (
          <p role="alert" className="text-deleted-foreground">
            {mutationErrorText(create.error)}
          </p>
        ) : null}
        <div className="flex justify-end">
          <Button type="submit" disabled={!title.trim() || create.isPending}>
            {m.issue_create()}
          </Button>
        </div>
      </form>
    </div>
  );
}

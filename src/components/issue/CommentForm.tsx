import { CircleCheck, CircleDot } from "lucide-react";
import { useState } from "react";
import { mutationErrorText } from "~/components/mutation-error.ts";
import type { Issue } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { addComment, editIssue } from "~/server/fns/issue-actions.ts";
import { MarkdownEditor } from "../MarkdownEditor.tsx";
import { Button } from "../ui/button.tsx";
import { useDraftGuard } from "./use-draft-guard.ts";
import { useIssueAction } from "./use-issue-action.ts";

/**
 * Neuer Kommentar unter der Timeline, daneben Schließen oder Wieder öffnen; mit Text kommentiert der Knopf zugleich,
 * wie in Forgejo.
 */
export function CommentForm({
  owner,
  repo,
  issue,
  canClose,
}: {
  owner: string;
  repo: string;
  issue: Issue;
  canClose: boolean;
}) {
  const key = { owner, repo, number: issue.number };
  const [body, setBody] = useState("");
  const comment = useIssueAction(key, (text: string) => addComment({ data: { ...key, body: text } }));
  const toggle = useIssueAction(key, async (text: string) => {
    if (text.trim()) await addComment({ data: { ...key, body: text } });
    await editIssue({ data: { ...key, state: issue.state === "open" ? "closed" : "open" } });
  });
  useDraftGuard(body.trim() !== "");
  const pending = comment.isPending || toggle.isPending;
  const error = comment.error ?? toggle.error;
  const submit = () => {
    if (!body.trim() || pending) return;
    comment.mutate(body, { onSuccess: () => setBody("") });
  };
  const closing = issue.state === "open";
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <MarkdownEditor
        owner={owner}
        repo={repo}
        value={body}
        onChange={setBody}
        label={m.comment_new()}
        placeholder={m.comment_placeholder()}
        onSubmitShortcut={submit}
      />
      {error ? (
        <p role="alert" className="text-deleted-foreground">
          {mutationErrorText(error)}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        {canClose && !issue.merged ? (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => toggle.mutate(body, { onSuccess: () => setBody("") })}
          >
            {closing ? <CircleCheck aria-hidden="true" /> : <CircleDot aria-hidden="true" />}
            {closing
              ? body.trim()
                ? m.issue_close_with_comment()
                : issue.isPull
                  ? m.pull_close()
                  : m.issue_close()
              : body.trim()
                ? m.issue_reopen_with_comment()
                : issue.isPull
                  ? m.pull_reopen()
                  : m.issue_reopen()}
          </Button>
        ) : null}
        <Button type="submit" disabled={!body.trim() || pending}>
          {m.comment_submit()}
        </Button>
      </div>
    </form>
  );
}

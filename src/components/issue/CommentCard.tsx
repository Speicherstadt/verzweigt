import { Pencil } from "lucide-react";
import { type ReactNode, useState } from "react";
import { mutationErrorText } from "~/components/mutation-error.ts";
import type { Person } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { Avatar } from "../Avatar.tsx";
import { Markdown } from "../Markdown.tsx";
import { MarkdownEditor } from "../MarkdownEditor.tsx";
import { RelativeTime } from "../RelativeTime.tsx";
import { Button } from "../ui/button.tsx";
import { useDraftGuard } from "./use-draft-guard.ts";

/** Text des Issues oder ein Kommentar: Kopf mit Person und Zeit, Markdown, auf Wunsch zum Bearbeiten */
export function CommentCard({
  owner,
  repo,
  author,
  createdAt,
  edited,
  body,
  bodyHtml,
  canEdit,
  onSave,
  badge,
}: {
  owner: string;
  repo: string;
  author: Person;
  createdAt: string;
  edited: boolean;
  body: string;
  bodyHtml: string;
  canEdit: boolean;
  onSave: (body: string) => Promise<unknown>;
  badge?: ReactNode;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  useDraftGuard(draft !== null && draft !== body);
  const save = async () => {
    if (draft === null || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(draft);
      setDraft(null);
    } catch (caught) {
      setError(caught);
    } finally {
      setSaving(false);
    }
  };
  return (
    <article className="flex gap-3">
      <Avatar src={author.avatar} name={author.login} size={32} className="mt-0.5 hidden sm:flex" />
      <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-border bg-surface">
        <header className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border-subtle bg-muted/50 px-4 py-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{author.login}</span>
          <RelativeTime iso={createdAt} />
          {edited ? <span>· {m.comment_edited()}</span> : null}
          {badge}
          {canEdit && draft === null ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className="-my-1.5 ml-auto"
              aria-label={m.comment_edit()}
              title={m.comment_edit()}
              onClick={() => setDraft(body)}
            >
              <Pencil aria-hidden="true" />
            </Button>
          ) : null}
        </header>
        {draft !== null ? (
          <div className="flex flex-col gap-3 p-3">
            <MarkdownEditor
              owner={owner}
              repo={repo}
              value={draft}
              onChange={setDraft}
              label={m.comment_edit()}
              autoFocus
              onSubmitShortcut={save}
              onCancel={() => setDraft(null)}
            />
            {error ? (
              <p role="alert" className="text-deleted-foreground">
                {mutationErrorText(error)}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDraft(null)}>
                {m.action_cancel()}
              </Button>
              <Button size="sm" onClick={save} disabled={saving}>
                {m.action_save()}
              </Button>
            </div>
          </div>
        ) : bodyHtml ? (
          <Markdown html={bodyHtml} className="px-4 py-3" />
        ) : (
          <p className="px-4 py-3 text-muted-foreground italic">{m.comment_no_description()}</p>
        )}
      </div>
    </article>
  );
}

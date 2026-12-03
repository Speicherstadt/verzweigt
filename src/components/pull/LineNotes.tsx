import { MessageSquarePlus, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Draft, LineNotes as Notes } from "~/lib/review-drafts.ts";
import { m } from "~/paraglide/messages.js";
import { useDraftGuard } from "../issue/use-draft-guard.ts";
import { MarkdownEditor } from "../MarkdownEditor.tsx";
import { Badge } from "../ui/badge.tsx";
import { Button } from "../ui/button.tsx";
import { ReviewThread } from "./ReviewThread.tsx";

/** Formular für einen Zeilenkommentar, der dem Review hinzugefügt wird */
export function DraftForm({
  owner,
  repo,
  initial = "",
  onSave,
  onCancel,
}: {
  owner: string;
  repo: string;
  initial?: string;
  onSave: (body: string) => void;
  onCancel: () => void;
}) {
  const [body, setBody] = useState(initial);
  useDraftGuard(body.trim() !== "" && body !== initial);
  const save = () => {
    if (body.trim()) onSave(body);
  };
  return (
    <form
      className="flex flex-col gap-2 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <MarkdownEditor
        owner={owner}
        repo={repo}
        value={body}
        onChange={setBody}
        label={m.review_line_comment()}
        placeholder={m.comment_placeholder()}
        autoFocus
        onSubmitShortcut={save}
        onCancel={onCancel}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          {m.action_cancel()}
        </Button>
        <Button type="submit" size="sm" disabled={!body.trim()}>
          {initial ? m.action_save() : m.review_add_comment()}
        </Button>
      </div>
    </form>
  );
}

function DraftCard({
  owner,
  repo,
  draft,
  onEdit,
  onRemove,
}: {
  owner: string;
  repo: string;
  draft: Draft;
  onEdit: (body: string) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <DraftForm
        owner={owner}
        repo={repo}
        initial={draft.body}
        onSave={(body) => {
          onEdit(body);
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  return (
    <article className="flex items-start gap-2 rounded-lg border border-dashed border-border px-3 py-2">
      <Badge variant="warning">{m.review_pending()}</Badge>
      <p className="min-w-0 flex-1 text-sm break-words whitespace-pre-wrap">{draft.body}</p>
      <Button variant="ghost" size="icon-sm" aria-label={m.review_edit_draft()} onClick={() => setEditing(true)}>
        <Pencil aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={m.review_remove_draft()}
        onClick={() => {
          if (window.confirm(m.draft_discard())) onRemove();
        }}
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </article>
  );
}

/**
 * Was unter einer Zeile des Diffs steht: Fäden am aktuellen Kopf, eigene Entwürfe und „Antworten“. In Forgejo 17 kennt
 * die API keine Antworten; eine Antwort ist ein Zeilenkommentar an derselben Stelle im nächsten Review.
 */
export function LineNotesView({
  owner,
  repo,
  number,
  notes,
  canReview,
  mayEdit,
  onAdd,
  onEdit,
  onRemove,
}: {
  owner: string;
  repo: string;
  number: number;
  notes: Notes;
  canReview: boolean;
  mayEdit: (login: string) => boolean;
  onAdd: (body: string) => void;
  onEdit: (id: string, body: string) => void;
  onRemove: (id: string) => void;
}) {
  const [replying, setReplying] = useState(false);
  return (
    <div className="flex flex-col gap-2 border-y border-border bg-background p-3 font-sans text-sm whitespace-normal">
      {notes.threads.map((thread) => (
        <ReviewThread
          key={thread.id}
          owner={owner}
          repo={repo}
          number={number}
          thread={thread}
          context={false}
          mayEdit={mayEdit}
        />
      ))}
      {notes.drafts.map((draft) => (
        <DraftCard
          key={draft.id}
          owner={owner}
          repo={repo}
          draft={draft}
          onEdit={(body) => onEdit(draft.id, body)}
          onRemove={() => onRemove(draft.id)}
        />
      ))}
      {canReview && notes.threads.length > 0 ? (
        replying ? (
          <div className="rounded-xl border border-border bg-surface">
            <DraftForm
              owner={owner}
              repo={repo}
              onSave={(body) => {
                onAdd(body);
                setReplying(false);
              }}
              onCancel={() => setReplying(false)}
            />
          </div>
        ) : (
          <div>
            <Button variant="outline" size="sm" onClick={() => setReplying(true)}>
              <MessageSquarePlus aria-hidden="true" />
              {m.review_reply()}
            </Button>
          </div>
        )
      ) : null}
    </div>
  );
}

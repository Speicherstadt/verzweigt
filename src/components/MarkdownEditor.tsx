import { useMutation } from "@tanstack/react-query";
import { useId, useState } from "react";
import { cn } from "~/lib/cn.ts";
import { m } from "~/paraglide/messages.js";
import { previewMarkdown } from "~/server/fns/issue-actions.ts";
import { Markdown } from "./Markdown.tsx";

/**
 * Textfeld für Markdown mit Vorschau; die Vorschau rendert der Server wie den fertigen Text (Forgejo oder marked,
 * gesäubert). Der Text gehört dem Aufrufer (`value`, `onChange`).
 */
export function MarkdownEditor({
  owner,
  repo,
  value,
  onChange,
  label,
  placeholder,
  autoFocus,
  onSubmitShortcut,
}: {
  owner: string;
  repo: string;
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
  /** Strg+Enter bzw. ⌘+Enter */
  onSubmitShortcut?: () => void;
}) {
  const id = useId();
  const [tab, setTab] = useState<"write" | "preview">("write");
  const preview = useMutation({ mutationFn: (text: string) => previewMarkdown({ data: { owner, repo, text } }) });
  const showPreview = () => {
    setTab("preview");
    preview.mutate(value);
  };
  const tabClass = (active: boolean) =>
    cn(
      "rounded-md px-2.5 py-1 text-sm",
      active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
    );
  return (
    <div className="flex flex-col rounded-lg border border-border bg-surface focus-within:ring-2 focus-within:ring-ring">
      <div role="tablist" aria-label={label} className="flex gap-1 border-b border-border p-1.5">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "write"}
          aria-controls={`${id}-write`}
          className={tabClass(tab === "write")}
          onClick={() => setTab("write")}
        >
          {m.editor_write()}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "preview"}
          aria-controls={`${id}-preview`}
          className={tabClass(tab === "preview")}
          onClick={showPreview}
        >
          {m.editor_preview()}
        </button>
      </div>
      {tab === "write" ? (
        <div id={`${id}-write`} role="tabpanel">
          <textarea
            aria-label={label}
            value={value}
            placeholder={placeholder}
            // biome-ignore lint/a11y/noAutofocus: nur nach einem Klick auf „Bearbeiten“ oder „Neues Issue“
            autoFocus={autoFocus}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && onSubmitShortcut) {
                event.preventDefault();
                onSubmitShortcut();
              }
            }}
            className="block min-h-36 w-full resize-y rounded-b-lg bg-transparent px-3 py-2.5 font-sans text-sm placeholder:text-muted-foreground focus:outline-none"
          />
        </div>
      ) : (
        <div id={`${id}-preview`} role="tabpanel" className="min-h-36 px-4 py-3">
          {preview.isPending ? (
            <p className="text-muted-foreground">{m.editor_loading()}</p>
          ) : preview.data ? (
            <Markdown html={preview.data} />
          ) : (
            <p className="text-muted-foreground">{m.editor_nothing()}</p>
          )}
        </div>
      )}
    </div>
  );
}

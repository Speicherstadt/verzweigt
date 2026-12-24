import { Paperclip } from "lucide-react";
import { useRef } from "react";
import { m } from "~/paraglide/messages.js";
import { Button } from "./ui/button.tsx";

/** Leiste unter dem Editor: Dateien auswählen, was gerade lädt und was nicht ging */
export function AttachBar({
  uploading,
  error,
  onFiles,
}: {
  uploading: string | null;
  error: string | null;
  /** Ohne kein Knopf, etwa in der Vorschau */
  onFiles?: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-subtle px-1.5 py-1 text-[13px] text-muted-foreground">
      {onFiles ? (
        <Button variant="ghost" size="sm" onClick={() => input.current?.click()}>
          <Paperclip aria-hidden="true" />
          {m.attachment_add()}
        </Button>
      ) : null}
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          onFiles?.([...(event.target.files ?? [])]);
          // Dieselbe Datei soll sich noch einmal wählen lassen
          event.target.value = "";
        }}
      />
      <span role="status" className="min-w-0 truncate">
        {uploading ? m.attachment_uploading({ name: uploading }) : ""}
      </span>
      {error ? (
        <p role="alert" className="w-full px-2.5 pb-1 text-deleted-foreground">
          {error}
        </p>
      ) : null}
    </div>
  );
}

import { Check, ChevronDown, Copy } from "lucide-react";
import { useState } from "react";
import { m } from "~/paraglide/messages.js";
import { Button } from "./ui/button.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover.tsx";

/** Kopiert einen Text in die Zwischenablage und zeigt kurz einen Haken */
export function useCopy(): [boolean, (text: string) => void] {
  const [copied, setCopied] = useState(false);
  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return [copied, copy];
}

/**
 * Kopier-Knopf mit Haken und einer Ansage für Screenreader; `text` darf den Text erst beim Klick holen. `label`
 * unterscheidet mehrere Knöpfe auf einer Seite.
 */
export function CopyButton({ text, label = m.copy() }: { text: () => string | Promise<string>; label?: string }) {
  const [copied, copy] = useCopy();
  return (
    <>
      <Button
        variant="outline"
        size="icon-sm"
        onClick={() => void Promise.resolve(text()).then(copy)}
        aria-label={label}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </Button>
      <span role="status" className="sr-only">
        {copied ? m.copied() : ""}
      </span>
    </>
  );
}

function CloneRow({ label, url }: { label: string; url: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1.5">
        <input
          readOnly
          value={url}
          aria-label={label}
          onFocus={(event) => event.currentTarget.select()}
          className="h-8 min-w-0 flex-1 rounded-md border border-border bg-muted px-2 font-mono text-xs"
        />
        <CopyButton text={() => url} />
      </div>
    </div>
  );
}

/** „Klonen“ mit HTTPS- und SSH-Adresse zum Kopieren */
export function CloneButton({ https, ssh }: { https: string; ssh: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm">
          {m.clone()}
          <ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      {/* Breit genug für die übliche HTTPS-Adresse, auf dem Telefon höchstens Bildschirmbreite mit Rand */}
      <PopoverContent
        align="end"
        collisionPadding={16}
        className="flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-3 p-3"
      >
        {/* i18n-ignore: Protokollnamen */}
        {https ? <CloneRow label="HTTPS" url={https} /> : null}
        {/* i18n-ignore: Protokollnamen */}
        {ssh ? <CloneRow label="SSH" url={ssh} /> : null}
      </PopoverContent>
    </Popover>
  );
}

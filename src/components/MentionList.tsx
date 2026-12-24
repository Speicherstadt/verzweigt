import { useEffect, useRef } from "react";
import { cn } from "~/lib/cn.ts";
import { m } from "~/paraglide/messages.js";
import type { Suggestion } from "~/queries/mentions.ts";
import { Avatar } from "./Avatar.tsx";
import { IssueStateIcon } from "./IssueBits.tsx";

/** So breit ist die Liste höchstens (w-72) */
const WIDTH_REM = 18;

/** Die Vorschläge unter der Zeile mit dem Cursor; Fokus und Tasten bleiben im Textfeld (useMentions) */
export function MentionList({
  id,
  items,
  index,
  position,
  onChoose,
}: {
  id: string;
  items: Suggestion[];
  index: number;
  position: { top: number; left: number } | null;
  onChoose: (index: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Die Auswahl scrollt ins Bild, sobald sie wechselt
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [index]);
  return (
    <>
      <span role="status" className="sr-only">
        {position ? m.mentions_status({ count: items.length }) : ""}
      </span>
      {position ? (
        <div
          ref={list}
          id={id}
          role="listbox"
          aria-label={m.mentions_label()}
          style={{ top: position.top + 4, left: `max(0px, min(${position.left}px, 100% - ${WIDTH_REM}rem))` }}
          className="absolute z-20 max-h-64 w-72 max-w-full overflow-y-auto rounded-lg border border-border bg-surface p-1 shadow-popover"
        >
          {items.map(({ insert, person, issue }, at) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: Die Tasten behandelt das Textfeld
            // biome-ignore lint/a11y/useFocusableInteractive: Der Fokus bleibt im Textfeld (aria-activedescendant)
            <div
              key={insert}
              id={`${id}-${at}`}
              role="option"
              aria-selected={at === index}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onChoose(at)}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted",
                at === index && "bg-muted",
              )}
            >
              {person ? <Avatar src={person.avatar} name={person.login} size={20} /> : null}
              {issue ? <IssueStateIcon item={issue} /> : null}
              <span className="shrink-0 font-medium">{person?.login ?? insert}</span>
              {issue ? <span className="truncate text-muted-foreground">{issue.title}</span> : null}
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}

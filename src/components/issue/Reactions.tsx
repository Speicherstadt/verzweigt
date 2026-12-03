import { SmilePlus } from "lucide-react";
import { useState } from "react";
import { cn } from "~/lib/cn.ts";
import { type ReactionGroup, reactionEmoji, reactionNames } from "~/lib/reactions.ts";
import { m } from "~/paraglide/messages.js";
import { Button } from "../ui/button.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover.tsx";

const CHIP = "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs tabular-nums";

/** Wer reagiert hat, als Satz für Tooltip und Screenreader */
function whoReacted(group: ReactionGroup): string {
  const { names, more } = reactionNames(group.logins);
  const name = `:${group.content}:`;
  return more > 0 ? m.reaction_by_more({ names, count: more, name }) : m.reaction_by({ names, name });
}

/**
 * Reaktionen unter einem Text: je Art Zeichen und Zahl, die eigenen hervorgehoben, wer reagiert hat im Tooltip. Wer
 * reagieren darf, schaltet mit einem Klick um und wählt weitere über den kleinen Knopf; sonst nur die Anzeige.
 */
export function Reactions({
  groups,
  allowed,
  canReact,
  busy,
  error,
  onToggle,
}: {
  groups: ReactionGroup[];
  allowed: string[];
  canReact: boolean;
  busy: boolean;
  error: string | null;
  onToggle: (content: string, add: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  if (groups.length === 0 && !canReact) return null;
  const mine = new Set(groups.filter((group) => group.mine).map((group) => group.content));
  return (
    <div className="flex flex-col gap-2 px-4 pb-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {groups.map((group) =>
          canReact ? (
            <button
              key={group.content}
              type="button"
              aria-pressed={group.mine}
              aria-label={`${group.count} ${whoReacted(group)}`}
              title={whoReacted(group)}
              disabled={busy}
              onClick={() => onToggle(group.content, !group.mine)}
              className={cn(
                CHIP,
                "disabled:opacity-50",
                group.mine ? "border-accent bg-accent-soft text-foreground" : "border-border bg-surface hover:bg-muted",
              )}
            >
              <span aria-hidden="true">{reactionEmoji(group.content)}</span>
              {group.count}
            </button>
          ) : (
            <span key={group.content} title={whoReacted(group)} className={cn(CHIP, "border-border bg-surface")}>
              <span aria-hidden="true">{reactionEmoji(group.content)}</span>
              {group.count}
              <span className="sr-only">{whoReacted(group)}</span>
            </span>
          ),
        )}
        {canReact && allowed.length > 0 ? (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="size-7 rounded-full text-muted-foreground"
                aria-label={m.reaction_add()}
                title={m.reaction_add()}
                disabled={busy}
              >
                <SmilePlus aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-1.5">
              <div className="flex max-w-64 flex-wrap gap-0.5">
                {allowed.map((content) => (
                  <Button
                    key={content}
                    variant="ghost"
                    size="icon-sm"
                    aria-pressed={mine.has(content)}
                    aria-label={`:${content}:`}
                    title={`:${content}:`}
                    className={cn("text-base", mine.has(content) && "bg-accent-soft")}
                    onClick={() => {
                      setOpen(false);
                      onToggle(content, !mine.has(content));
                    }}
                  >
                    <span aria-hidden="true">{reactionEmoji(content)}</span>
                  </Button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-deleted-foreground">
          {error}
        </p>
      ) : null}
    </div>
  );
}

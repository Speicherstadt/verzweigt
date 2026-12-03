import { CircleCheck, CircleDot, Milestone as MilestoneIcon, Tag } from "lucide-react";
import { cn } from "~/lib/cn.ts";
import { labelColors } from "~/lib/label.ts";
import type { Label } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";

/** Label in seiner Farbe aus Forgejo, Schrift schwarz oder weiß nach Kontrast (src/lib/label.ts) */
export function LabelBadge({
  label,
  className,
}: {
  label: Pick<Label, "name" | "color" | "description">;
  className?: string;
}) {
  const colors = labelColors(label.color);
  return (
    <span
      title={label.description || undefined}
      style={colors ?? undefined}
      className={cn(
        "inline-flex max-w-full items-center truncate rounded-full px-2 py-px text-xs font-medium",
        colors ? "" : "border border-border text-subtle-foreground",
        className,
      )}
    >
      {label.name}
    </span>
  );
}

/** Offen (Akzent) oder geschlossen (gedämpft), mit Text für Screenreader */
export function IssueStateIcon({ state, className }: { state: "open" | "closed"; className?: string }) {
  const Icon = state === "open" ? CircleDot : CircleCheck;
  return (
    <Icon
      role="img"
      aria-label={state === "open" ? m.issue_state_open() : m.issue_state_closed()}
      className={cn("size-4 shrink-0", state === "open" ? "text-added-foreground" : "text-muted-foreground", className)}
    />
  );
}

/** Zustand als Kennzeichen im Kopf eines Issues */
export function IssueStateBadge({ state }: { state: "open" | "closed" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium",
        state === "open" ? "bg-added text-added-foreground" : "bg-muted text-subtle-foreground",
      )}
    >
      {state === "open" ? (
        <CircleDot aria-hidden="true" className="size-4" />
      ) : (
        <CircleCheck aria-hidden="true" className="size-4" />
      )}
      {state === "open" ? m.issue_state_open() : m.issue_state_closed()}
    </span>
  );
}

/** Gesetzter Filter über der Liste: Label oder Meilenstein mit Namen */
export function FilterChip({ text, milestone = false }: { text: string; milestone?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-px text-xs font-medium">
      {milestone ? (
        <MilestoneIcon aria-hidden="true" className="size-3.5" />
      ) : (
        <Tag aria-hidden="true" className="size-3.5" />
      )}
      {text}
    </span>
  );
}

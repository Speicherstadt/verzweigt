import {
  CircleCheck,
  CircleDot,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  GitPullRequestDraft,
  type LucideIcon,
  Milestone as MilestoneIcon,
  Tag,
} from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn.ts";
import { labelColors } from "~/lib/label.ts";
import type { IssueSummary, Label } from "~/lib/types.ts";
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

type Stateful = Pick<IssueSummary, "state" | "isPull" | "merged" | "draft">;

type StateLook = { icon: LucideIcon; label: string; text: string; badge: string };

/**
 * Zustand eines Issues oder Pull Requests: offen (hinzugefügt), Entwurf und geschlossenes Issue (gedämpft),
 * geschlossener Pull Request (gelöscht), gemergt (Akzent), wie die Farben in Forgejo.
 */
function stateLook(item: Stateful): StateLook {
  if (!item.isPull) {
    return item.state === "open"
      ? {
          icon: CircleDot,
          label: m.issue_state_open(),
          text: "text-added-foreground",
          badge: "bg-added text-added-foreground",
        }
      : {
          icon: CircleCheck,
          label: m.issue_state_closed(),
          text: "text-muted-foreground",
          badge: "bg-muted text-subtle-foreground",
        };
  }
  if (item.merged)
    return {
      icon: GitMerge,
      label: m.pull_state_merged(),
      text: "text-accent",
      badge: "bg-accent text-accent-foreground",
    };
  if (item.state === "closed")
    return {
      icon: GitPullRequestClosed,
      label: m.issue_state_closed(),
      text: "text-deleted-foreground",
      badge: "bg-deleted text-deleted-foreground",
    };
  if (item.draft)
    return {
      icon: GitPullRequestDraft,
      label: m.pull_state_draft(),
      text: "text-muted-foreground",
      badge: "bg-muted text-subtle-foreground",
    };
  return {
    icon: GitPullRequest,
    label: m.issue_state_open(),
    text: "text-added-foreground",
    badge: "bg-added text-added-foreground",
  };
}

/** Zustand als Symbol in Listen, mit Text für Screenreader */
export function IssueStateIcon({ item, className }: { item: Stateful; className?: string }) {
  const look = stateLook(item);
  return <look.icon role="img" aria-label={look.label} className={cn("size-4 shrink-0", look.text, className)} />;
}

/** Zustand als Kennzeichen im Kopf eines Issues oder Pull Requests */
export function IssueStateBadge({ item }: { item: Stateful }) {
  const look = stateLook(item);
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium", look.badge)}>
      <look.icon aria-hidden="true" className="size-4" />
      {look.label}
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

/** Gesetzte Filter für IssuesBrowser: Label und Meilenstein, je mit Knopf zum Entfernen */
export function activeFilters(
  search: { label: string; milestone: string },
  go: (next: { label?: string; milestone?: string; page: number }) => void,
): { key: string; label: ReactNode; remove: () => void }[] {
  return [
    ...(search.label
      ? [{ key: "label", label: <FilterChip text={search.label} />, remove: () => go({ label: "", page: 1 }) }]
      : []),
    ...(search.milestone
      ? [
          {
            key: "milestone",
            label: <FilterChip text={search.milestone} milestone />,
            remove: () => go({ milestone: "", page: 1 }),
          },
        ]
      : []),
  ];
}

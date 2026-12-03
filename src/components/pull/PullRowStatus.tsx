import { CircleAlert, CircleCheck, CircleDot, CircleX, Eye, GitPullRequestDraft } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn.ts";
import { hasConflict } from "~/lib/pull-filters.ts";
import type { PullSummary, ReviewStatus } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { CHECK_ICON, CHECK_SHORT } from "./CheckBits.tsx";

const REVIEW: Record<ReviewStatus, { icon: ReactNode; className: string; text: () => string }> = {
  approved: {
    icon: <CircleCheck aria-hidden="true" />,
    className: "text-added-foreground",
    text: m.pull_review_approved,
  },
  changes_requested: {
    icon: <CircleX aria-hidden="true" />,
    className: "text-deleted-foreground",
    text: m.pull_review_changes,
  },
  none: { icon: <CircleDot aria-hidden="true" />, className: "text-muted-foreground", text: m.pull_review_none },
};

/** Ein Merkmal: Symbol mit sichtbarem Text, damit es ohne Farbe und für Screenreader lesbar bleibt */
function Item({ icon, className, children }: { icon?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <li className={cn("flex items-center gap-1 [&_svg]:size-3.5", className)}>
      {icon}
      {children}
    </li>
  );
}

/**
 * Stand eines Pull Requests in der Liste: Prüfungen, Konflikt, Entwurf, Reviews, ob die angemeldete Person ein
 * Review schuldet, und die Größe. Bei geschlossenen nur die Größe.
 */
export function PullRowStatus({ pull }: { pull: PullSummary }) {
  const open = pull.state === "open";
  const review = REVIEW[pull.review];
  return (
    <ul aria-label={m.pull_row_status()} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      {open && pull.checks ? (
        <Item icon={CHECK_ICON[pull.checks].icon} className={CHECK_ICON[pull.checks].className}>
          {CHECK_SHORT[pull.checks]()}
        </Item>
      ) : null}
      {hasConflict(pull) ? (
        <Item icon={<CircleAlert aria-hidden="true" />} className="text-warning-foreground">
          {m.pull_conflict()}
        </Item>
      ) : null}
      {open && pull.draft ? (
        <Item icon={<GitPullRequestDraft aria-hidden="true" />} className="text-muted-foreground">
          {m.pull_state_draft()}
        </Item>
      ) : null}
      {open ? (
        <Item icon={review.icon} className={review.className}>
          {review.text()}
        </Item>
      ) : null}
      {open && pull.waitingOnViewer ? (
        <Item icon={<Eye aria-hidden="true" />} className="font-medium text-foreground">
          {m.pull_review_requested_you()}
        </Item>
      ) : null}
      <Item className="text-muted-foreground">
        <span aria-hidden="true">
          <span className="text-added-foreground">+{pull.additions}</span>{" "}
          <span className="text-deleted-foreground">−{pull.deletions}</span>
        </span>
        <span className="sr-only">
          {m.pull_lines_changed({ additions: pull.additions, deletions: pull.deletions })}
        </span>
        <span>· {m.pull_files({ files: pull.changedFiles })}</span>
      </Item>
    </ul>
  );
}

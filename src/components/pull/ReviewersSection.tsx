import { CircleCheck, CircleX, Eye, MessageSquare } from "lucide-react";
import type { Review, ReviewState } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { Avatar } from "../Avatar.tsx";
import { Section } from "../issue/IssueSidebar.tsx";

const ICON: Record<ReviewState, { icon: typeof CircleCheck; label: () => string; className: string }> = {
  approved: { icon: CircleCheck, label: m.reviewer_approved, className: "text-added-foreground" },
  changes_requested: { icon: CircleX, label: m.reviewer_changes_requested, className: "text-deleted-foreground" },
  commented: { icon: MessageSquare, label: m.reviewer_commented, className: "text-muted-foreground" },
  request_review: { icon: Eye, label: m.reviewer_requested, className: "text-muted-foreground" },
  pending: { icon: Eye, label: m.reviewer_requested, className: "text-muted-foreground" },
};

/** Je Person ihr letztes Review, ohne verworfene; so zeigt Forgejo die Reviewer */
export function latestReviews(reviews: Review[]): Review[] {
  const latest = new Map<string, Review>();
  for (const review of reviews) if (!review.dismissed) latest.set(review.author.login, review);
  return [...latest.values()];
}

export function ReviewersSection({ reviews }: { reviews: Review[] }) {
  const latest = latestReviews(reviews);
  return (
    <Section title={m.pull_sidebar_reviewers()}>
      {latest.length === 0 ? (
        <p className="text-muted-foreground">{m.pull_sidebar_no_reviews()}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {latest.map((review) => {
            const look = ICON[review.state];
            return (
              <li key={review.author.login} className="flex items-center gap-2">
                <Avatar src={review.author.avatar} name={review.author.login} size={20} />
                <span className="min-w-0 flex-1 truncate">{review.author.login}</span>
                <look.icon role="img" aria-label={look.label()} className={`size-4 shrink-0 ${look.className}`} />
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

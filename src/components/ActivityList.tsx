import { Link } from "@tanstack/react-router";
import { Activity as ActivityIcon } from "lucide-react";
import type { Activity, ActivityOp } from "~/lib/types.ts";
import { m } from "~/paraglide/messages.js";
import { Avatar } from "./Avatar.tsx";
import { EmptyState } from "./EmptyState.tsx";
import { RelativeTime } from "./RelativeTime.tsx";

/** Was die Person getan hat, als kurzer Satzteil hinter ihrem Namen */
function actionText(activity: Activity): string {
  const { ref, number } = activity;
  const texts: Record<ActivityOp, () => string> = {
    create_repo: () => m.activity_create_repo(),
    rename_repo: () => m.activity_rename_repo(),
    star_repo: () => m.activity_star_repo(),
    commit_repo: () => m.activity_commit_repo({ ref }),
    push_tag: () => m.activity_push_tag({ ref }),
    delete_tag: () => m.activity_delete_tag({ ref }),
    delete_branch: () => m.activity_delete_branch({ ref }),
    create_issue: () => m.activity_create_issue(),
    comment_issue: () => m.activity_comment_issue(),
    close_issue: () => m.activity_close_issue(),
    reopen_issue: () => m.activity_reopen_issue(),
    create_pull_request: () => m.activity_create_pull_request({ number }),
    comment_pull: () => m.activity_comment_pull({ number }),
    merge_pull_request: () => m.activity_merge_pull_request({ number }),
    close_pull_request: () => m.activity_close_pull_request({ number }),
    reopen_pull_request: () => m.activity_reopen_pull_request({ number }),
    approve_pull_request: () => m.activity_approve_pull_request({ number }),
    reject_pull_request: () => m.activity_reject_pull_request({ number }),
    publish_release: () => m.activity_publish_release(),
    other: () => m.activity_other(),
  };
  return texts[activity.op]();
}

const ISSUE_OPS: ActivityOp[] = ["create_issue", "comment_issue", "close_issue", "reopen_issue"];

/** Ziel des Eintrags: das Issue, wenn Verzweigt es zeigen kann, sonst das Repo */
function ActivityTarget({ activity }: { activity: Activity }) {
  const params = { owner: activity.owner, repo: activity.repo };
  const label = `${activity.owner}/${activity.repo}`;
  if (ISSUE_OPS.includes(activity.op) && activity.number > 0)
    return (
      <Link
        to="/$owner/$repo/issues/$number"
        params={{ ...params, number: String(activity.number) }}
        className="font-medium hover:underline"
      >
        {label}#{activity.number}
      </Link>
    );
  return (
    <Link to="/$owner/$repo" params={params} className="font-medium hover:underline">
      {label}
    </Link>
  );
}

function ActivityRow({ activity }: { activity: Activity }) {
  return (
    <li className="flex gap-3 border-b border-border-subtle px-4 py-3 last:border-0">
      <Avatar src={activity.actor.avatar} name={activity.actor.login} size={28} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="leading-snug">
          <Link to="/$owner" params={{ owner: activity.actor.login }} className="font-medium hover:underline">
            {activity.actor.login}
          </Link>{" "}
          <span className="text-subtle-foreground">{actionText(activity)}</span>{" "}
          {activity.owner ? <ActivityTarget activity={activity} /> : null}
        </p>
        {activity.text ? <p className="line-clamp-2 text-muted-foreground">{activity.text}</p> : null}
        {activity.commits.length > 0 ? (
          <ul className="flex flex-col gap-0.5">
            {activity.commits.map((commit) => (
              <li key={commit.sha} className="flex min-w-0 gap-2 text-xs">
                <Link
                  to="/$owner/$repo/commit/$sha"
                  params={{ owner: activity.owner, repo: activity.repo, sha: commit.sha }}
                  className="font-mono text-muted-foreground hover:underline"
                >
                  {commit.sha.slice(0, 10)}
                </Link>
                <span className="truncate">{commit.message}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <span className="text-xs text-muted-foreground">
          <RelativeTime iso={activity.createdAt} />
        </span>
      </div>
    </li>
  );
}

/** Aktivität aus dem Feed von Forgejo, neueste zuerst */
export function ActivityList({ items }: { items: Activity[] }) {
  if (items.length === 0)
    return (
      <EmptyState
        icon={<ActivityIcon aria-hidden="true" />}
        title={m.activity_empty()}
        text={m.activity_empty_text()}
      />
    );
  return (
    <ul>
      {items.map((activity) => (
        <ActivityRow key={activity.id} activity={activity} />
      ))}
    </ul>
  );
}

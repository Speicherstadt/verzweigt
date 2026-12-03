import { HOOK_EVENTS, type HookEvent } from "~/lib/webhooks.ts";
import { m } from "~/paraglide/messages.js";

/** Texte zu den Ereignissen eines Webhooks, gruppiert wie im Forgejo-UI (templates/webhook/shared-settings.tmpl) */
export const EVENT_TEXT: Record<HookEvent, () => string> = {
  create: m.hooks_event_create,
  delete: m.hooks_event_delete,
  fork: m.hooks_event_fork,
  push: m.hooks_event_push,
  repository: m.hooks_event_repository,
  release: m.hooks_event_release,
  wiki: m.hooks_event_wiki,
  issues: m.hooks_event_issues,
  issue_assign: m.hooks_event_assign,
  issue_label: m.hooks_event_label,
  issue_milestone: m.hooks_event_milestone,
  issue_comment: m.hooks_event_comment,
  pull_request: m.hooks_event_pull_request,
  pull_request_assign: m.hooks_event_assign,
  pull_request_label: m.hooks_event_label,
  pull_request_milestone: m.hooks_event_milestone,
  pull_request_comment: m.hooks_event_comment,
  pull_request_review: m.hooks_event_review,
  pull_request_review_request: m.hooks_event_review_request,
  pull_request_sync: m.hooks_event_sync,
};

const issueEvents = HOOK_EVENTS.filter((event) => event.startsWith("issue"));
const pullEvents = HOOK_EVENTS.filter((event) => event.startsWith("pull_request"));

export const EVENT_GROUPS = [
  {
    key: "repository",
    label: m.hooks_group_repository,
    events: HOOK_EVENTS.filter((event) => !issueEvents.includes(event) && !pullEvents.includes(event)),
  },
  { key: "issues", label: m.hooks_group_issues, events: issueEvents },
  { key: "pulls", label: m.hooks_group_pulls, events: pullEvents },
] as const;

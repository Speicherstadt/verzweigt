import type { IssuePage, Viewer } from "~/lib/types.ts";

/**
 * Was die angemeldete Person an einem Issue oder Pull Request darf, wie Forgejo es prüft: Titel, Text und Zustand
 * ändert im gesperrten Issue nur, wer Schreibrecht hat (routers/api/v1/permissions/req_edit_issue.go), im
 * archivierten Repo niemand.
 */
export function issuePermissions(page: Pick<IssuePage, "issue" | "archived" | "canTriage">, viewer: Viewer | null) {
  const isAuthor = viewer !== null && viewer.login === page.issue.author.login;
  const canEditIssue = page.canTriage || (isAuthor && !page.issue.locked && !page.archived);
  return { isAuthor, canEditIssue };
}

/** Wie Forgejo: Kommentare bearbeitet, wer sie geschrieben hat oder Schreibrecht hat, auch im gesperrten Issue */
export function commentEditor(page: Pick<IssuePage, "archived" | "canTriage">, viewer: Viewer | null) {
  return (login: string) => viewer !== null && !page.archived && (viewer.login === login || page.canTriage);
}

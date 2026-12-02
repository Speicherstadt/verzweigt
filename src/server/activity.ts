import { ACTIVITY_OPS, type Activity, type ActivityOp } from "../lib/types.ts";
import type { components } from "./forgejo/schema.gen.ts";

/**
 * Übersetzt den Feed von Forgejo (GET /users/{username}/activities/feeds) für das Dashboard. `content` hängt von der
 * Art ab (services/feed/action.go in Forgejo): bei Issues und Pull Requests ein JSON-Array [Nummer, Titel oder
 * Kommentar], in älteren Einträgen mit „|“ getrennt; bei Pushes JSON mit den Commits; bei Releases der Titel.
 */

type ApiActivity = components["schemas"]["Activity"];

/** Wie GetIssueInfos in models/activities/action.go: JSON-Array, sonst mit „|“ getrennt */
export function issueInfos(content: string): string[] {
  if (content.startsWith("[") && content.endsWith("]")) {
    try {
      const parsed: unknown = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch {
      return [];
    }
  }
  const [first = "", second = "", ...rest] = content.split("|");
  return rest.length > 0 ? [first, second, rest.join("|")] : [first, second];
}

type PushContent = { Commits?: { Sha1?: string; Message?: string }[] };

/** Commits eines Pushes, höchstens drei, mit der ersten Zeile der Nachricht */
export function pushCommits(content: string): Activity["commits"] {
  try {
    const parsed = JSON.parse(content) as PushContent;
    return (parsed.Commits ?? [])
      .slice(0, 3)
      .map((commit) => ({ sha: commit.Sha1 ?? "", message: (commit.Message ?? "").split("\n", 1)[0] ?? "" }))
      .filter((commit) => commit.sha);
  } catch {
    return [];
  }
}

const shortRef = (ref: string) => ref.replace(/^refs\/(heads|tags)\//, "");

const toOp = (op: string | undefined): ActivityOp =>
  (ACTIVITY_OPS as readonly string[]).includes(op ?? "") ? (op as ActivityOp) : "other";

const ISSUE_OPS = new Set<ActivityOp>([
  "create_issue",
  "comment_issue",
  "close_issue",
  "reopen_issue",
  "create_pull_request",
  "comment_pull",
  "merge_pull_request",
  "close_pull_request",
  "reopen_pull_request",
  "approve_pull_request",
  "reject_pull_request",
]);

/**
 * Kommentare im Feed sind Markdown; die Zeile zeigt sie als Klartext: Links und Bilder mit ihrem Text, ohne
 * Hervorhebungen, Code-Zeichen, Überschriften und Zitate.
 */
export function plainText(markdown: string): string {
  return (
    markdown
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/^\s{0,3}(#{1,6}|>+|[-*+]|\d+\.)\s+/gm, "")
      .replace(/(\*\*|~~|\*|`+)(?=\S)([\s\S]*?\S)\1/g, "$2")
      // Unterstriche nur an Wortgrenzen, wie in CommonMark: snake_case bleibt
      .replace(/(^|\W)(__|_)(?=\S)([\s\S]*?\S)\2(?!\w)/g, "$1$3")
      .replace(/\s+/g, " ")
      .trim()
  );
}

export function toActivity(activity: ApiActivity): Activity {
  const op = toOp(activity.op_type);
  const content = activity.content ?? "";
  const [number = "", text = "", extra = ""] = ISSUE_OPS.has(op) ? issueInfos(content) : [];
  return {
    id: activity.id ?? 0,
    op,
    actor: { login: activity.act_user?.login ?? "", avatar: activity.act_user?.avatar_url ?? "" },
    owner: activity.repo?.owner?.login ?? "",
    repo: activity.repo?.name ?? "",
    ref: shortRef(activity.ref_name ?? ""),
    number: Number.parseInt(number, 10) || 0,
    // Bei Zustimmung und Änderungswunsch steht an zweiter Stelle der Name, der Kommentar an dritter
    text: plainText(
      ISSUE_OPS.has(op)
        ? op === "approve_pull_request" || op === "reject_pull_request"
          ? extra
          : text
        : op === "publish_release"
          ? content
          : "",
    ),
    commits: op === "commit_repo" ? pushCommits(content) : [],
    createdAt: activity.created ?? "",
  };
}

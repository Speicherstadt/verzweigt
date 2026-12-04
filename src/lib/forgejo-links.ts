import type { RunStatus } from "./action-types.ts";
import { encodePath, type RefKind } from "./paths.ts";

/**
 * Abbildung zwischen den Seiten von Verzweigt und denen des Forgejo-UI, an einer Stelle (ARCHITECTURE.md,
 * Abgrenzung). Die Pfade folgen den Routen von Forgejo (routers/web/web.go: /{owner}/{repo}/src/branch/…,
 * /commit/{sha}, /commits/branch/…, /branches, /releases, /releases/new, /releases/edit/{tag}, /raw/…, /media/…, /issues, /issues/{index}, /issues/new,
 * /milestones, /labels, /pulls, /pulls/{index}/commits und /files, /compare/{base}...{head}, /actions und /actions/runs/{index}/jobs/{job},
 * /settings mit /settings/collaboration, /settings/branches, /settings/tags, /settings/hooks, /settings/keys und
 * /settings/actions; /org/{org}/settings/…, /org/{org}/members, /org/{org}/teams/{team} und /user/settings/…; für die Angemeldete / als Dashboard, /issues,
 * /pulls und /notifications).
 */

export type Page =
  | { kind: "explore" }
  | { kind: "dashboard" | "my-issues" | "my-pulls" | "notifications" }
  | { kind: "issues" | "new-issue" | "milestones" | "labels"; owner: string; repo: string }
  | { kind: "issue"; owner: string; repo: string; number: number }
  | { kind: "pulls"; owner: string; repo: string }
  | { kind: "pull"; owner: string; repo: string; number: number; tab?: "commits" | "files" }
  | { kind: "owner"; owner: string }
  | { kind: "repo"; owner: string; repo: string }
  | { kind: "tree" | "blob"; owner: string; repo: string; ref: string; refKind: RefKind; path: string }
  | { kind: "commits"; owner: string; repo: string; ref: string; refKind: RefKind; path: string }
  | { kind: "commit"; owner: string; repo: string; sha: string }
  | { kind: "compare"; owner: string; repo: string; base: string; head: string }
  | { kind: "releases" | "branches" | "new-release"; owner: string; repo: string }
  | { kind: "edit-release"; owner: string; repo: string; tag: string }
  | { kind: "actions"; owner: string; repo: string; workflow?: string; status?: RunStatus }
  | { kind: "action-run"; owner: string; repo: string; number: number; job?: number }
  /** `section` ist der Pfad unter /settings, leer für die allgemeinen Einstellungen */
  | { kind: "settings"; owner: string; repo: string; section: string }
  /** Einstellungen einer Organisation oder der angemeldeten Person, `section` wie bei „settings“ */
  | { kind: "org-settings"; org: string; section: string }
  /** Mitglieder und Teams liegen in Forgejo neben den Einstellungen, nicht darunter */
  | { kind: "org-members"; org: string }
  | { kind: "org-teams"; org: string; team?: string }
  | { kind: "user-settings"; section: string };

/**
 * Forgejo filtert die Liste im UI nach dem Zustand als Zahl (Status in models/actions/status.go, `?status=`
 * in routers/web/repo/actions/actions.go); 0 heißt dort „alle“.
 */
const STATUS_NUMBER: Record<RunStatus, number> = {
  unknown: 0,
  success: 1,
  failure: 2,
  cancelled: 3,
  skipped: 4,
  waiting: 5,
  running: 6,
  blocked: 7,
};

function actionsQuery(workflow: string | undefined, status: RunStatus | undefined): string {
  const params = new URLSearchParams();
  if (workflow) params.set("workflow", workflow);
  if (status && STATUS_NUMBER[status] > 0) params.set("status", String(STATUS_NUMBER[status]));
  const query = params.toString();
  return query ? `?${query}` : "";
}

const repoBase = (owner: string, repo: string) => `/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

const refPart = (kind: RefKind, ref: string) => `${kind}/${encodePath(ref)}`;

/** URL derselben Seite im Forgejo-UI */
export function forgejoUrl(forgejo: string, page: Page): string {
  switch (page.kind) {
    case "explore":
      return `${forgejo}/explore/repos`;
    case "dashboard":
      return `${forgejo}/`;
    case "my-issues":
      return `${forgejo}/issues`;
    case "my-pulls":
      return `${forgejo}/pulls`;
    case "notifications":
      return `${forgejo}/notifications`;
    case "issues":
      return `${forgejo}${repoBase(page.owner, page.repo)}/issues`;
    case "new-issue":
      return `${forgejo}${repoBase(page.owner, page.repo)}/issues/new`;
    case "milestones":
    case "labels":
      return `${forgejo}${repoBase(page.owner, page.repo)}/${page.kind}`;
    case "issue":
      return `${forgejo}${repoBase(page.owner, page.repo)}/issues/${page.number}`;
    case "pulls":
      return `${forgejo}${repoBase(page.owner, page.repo)}/pulls`;
    case "pull":
      return `${forgejo}${repoBase(page.owner, page.repo)}/pulls/${page.number}${page.tab ? `/${page.tab}` : ""}`;
    case "owner":
      return `${forgejo}/${encodeURIComponent(page.owner)}`;
    case "repo":
      return `${forgejo}${repoBase(page.owner, page.repo)}`;
    case "tree":
    case "blob":
      return joinUrl(`${forgejo}${repoBase(page.owner, page.repo)}/src/${refPart(page.refKind, page.ref)}`, page.path);
    case "commits":
      return joinUrl(
        `${forgejo}${repoBase(page.owner, page.repo)}/commits/${refPart(page.refKind, page.ref)}`,
        page.path,
      );
    case "commit":
      return `${forgejo}${repoBase(page.owner, page.repo)}/commit/${encodeURIComponent(page.sha)}`;
    case "compare":
      return `${forgejo}${repoBase(page.owner, page.repo)}/compare/${encodePath(page.base)}...${encodePath(page.head)}`;
    case "releases":
    case "branches":
      return `${forgejo}${repoBase(page.owner, page.repo)}/${page.kind}`;
    case "new-release":
      return `${forgejo}${repoBase(page.owner, page.repo)}/releases/new`;
    case "edit-release":
      return `${forgejo}${repoBase(page.owner, page.repo)}/releases/edit/${encodePath(page.tag)}`;
    case "actions":
      return `${forgejo}${repoBase(page.owner, page.repo)}/actions${actionsQuery(page.workflow, page.status)}`;
    case "action-run":
      // Der Job ist in Forgejo seine Stelle im Lauf, ab 0 (routers/web/repo/actions/view.go)
      return `${forgejo}${repoBase(page.owner, page.repo)}/actions/runs/${page.number}${page.job !== undefined ? `/jobs/${page.job}` : ""}`;
    case "settings":
      return `${forgejo}${repoBase(page.owner, page.repo)}/settings${page.section ? `/${page.section}` : ""}`;
    case "org-settings":
      return `${forgejo}/org/${encodeURIComponent(page.org)}/settings${page.section ? `/${page.section}` : ""}`;
    case "org-members":
      return `${forgejo}/org/${encodeURIComponent(page.org)}/members`;
    case "org-teams":
      return `${forgejo}/org/${encodeURIComponent(page.org)}/teams${page.team ? `/${encodeURIComponent(page.team)}` : ""}`;
    case "user-settings":
      return `${forgejo}/user/settings${page.section ? `/${page.section}` : ""}`;
  }
}

function joinUrl(base: string, path: string): string {
  const encoded = encodePath(path);
  return encoded ? `${base}/${encoded}` : base;
}

/** Was ein Link aus gerendertem Markdown in Verzweigt wird */
export type Rewritten = { href: string; internal: boolean };

const FORGEJO_REPO_LINK = /^\/([^/]+)\/([^/]+)\/(src|raw|media|commit|commits|releases)(?:\/(.*))?$/;

/**
 * Schreibt einen Link aus dem HTML von POST /markdown um: Seiten, die Verzweigt kann, zeigen auf Verzweigt, alles
 * andere bleibt bei Forgejo (absolut). Externe Links bleiben, wie sie sind. `forgejo` ohne abschließenden Schrägstrich.
 * Bilder (`target: "image"`) zeigen immer auf die Rohdatei, auch wenn Forgejo /src/… schreibt.
 */
export function rewriteForgejoLink(href: string, forgejo: string, target: "link" | "image" = "link"): Rewritten {
  const trimmed = href.trim();
  if (trimmed.startsWith("#") || trimmed === "") return { href: trimmed, internal: true };
  let pathAndQuery: string;
  if (trimmed.startsWith(`${forgejo}/`)) pathAndQuery = trimmed.slice(forgejo.length);
  else if (trimmed.startsWith("/") && !trimmed.startsWith("//")) pathAndQuery = trimmed;
  else return { href: trimmed, internal: false };

  const [path = "", hash = ""] = pathAndQuery.split("#", 2);
  const suffix = hash ? `#${hash}` : "";
  const match = FORGEJO_REPO_LINK.exec(path.split("?")[0] ?? "");
  if (!match) return { href: `${forgejo}${pathAndQuery}`, internal: false };
  const [, owner, repo, section, rest = ""] = match;
  const base = `/${owner}/${repo}`;
  if (target === "image" && (section === "src" || section === "raw" || section === "media")) {
    return { href: `${base}/raw/${stripRefKind(rest)}`, internal: true };
  }
  switch (section) {
    case "src":
      return { href: `${base}/blob/${stripRefKind(rest)}${suffix}`, internal: true };
    case "raw":
    case "media":
      return { href: `${base}/raw/${stripRefKind(rest)}`, internal: true };
    case "commit":
      return { href: `${base}/commit/${rest}${suffix}`, internal: true };
    case "commits":
      return { href: `${base}/commits/${stripRefKind(rest)}`, internal: true };
    default:
      return { href: `${base}/releases`, internal: true };
  }
}

/** „branch/main/docs“ → „main/docs“: Verzweigt löst die Art des Refs selbst auf */
function stripRefKind(rest: string): string {
  return rest.replace(/^(branch|tag|commit)\//, "");
}

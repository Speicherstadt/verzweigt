import { forgejoUrl } from "./forgejo-links.ts";

/**
 * Texte der Seite „Agenten verbinden“ (/user/settings/agents): empfohlene Scopes, Link auf das Formular für ein
 * Token in Forgejo, ein Skill und die Konfiguration eines MCP-Servers. Alles entsteht nur aus der URL der Instanz;
 * Verzweigt erzeugt, speichert und zeigt kein Token.
 */

/**
 * Was ein Agent für Pull Requests, Reviews, Merge, Actions und Issues braucht, ohne Admin. Die Kategorie entscheidet
 * `tokenRequiresScopes` in routers/api/v1/api.go: Pull Requests, Reviews, Merge, Commit-Status und Actions liegen
 * unter `repository`, Issues und alle Kommentare (auch an Pull Requests, `…/issues/{index}/comments`) unter `issue`,
 * `GET /user` unter `user`. Schreiben schließt Lesen ein (models/auth/access_token_scope.go).
 */
export const AGENT_SCOPES = ["write:repository", "write:issue", "read:user"] as const;

export type AgentScope = (typeof AGENT_SCOPES)[number];

/** Name, unter dem das Token in Forgejo erscheint; die Person kann ihn im Formular ändern */
const TOKEN_NAME = "agent";

/**
 * Formular „Neues Token“ in Forgejo mit Name, Zugriff auf alle Repos und den Scopes vorausgefüllt: Die GET-Route
 * bindet `NewAccessTokenGetForm` (routers/web/web.go, services/forms/user_form.go) und die Vorlage
 * templates/user/settings/access_token_edit.tmpl wählt die übergebenen Werte vor. Die URL enthält kein Geheimnis.
 */
export function tokenFormUrl(forgejo: string): string {
  const params = new URLSearchParams({ name: TOKEN_NAME, resource: "all" });
  for (const scope of AGENT_SCOPES) params.append("scope", scope);
  return `${forgejoUrl(forgejo, { kind: "user-settings", section: "applications/tokens/new" })}?${params}`;
}

/** Name der Umgebungsvariable, aus der der Skill das Token liest */
export const TOKEN_VARIABLE = "FORGEJO_TOKEN";

/**
 * Skill für Agenten mit Shell (SKILL.md mit Frontmatter `name` und `description`). Die Endpunkte stehen in
 * routers/api/v1/api.go, die Werte für `event` in modules/structs/pull_review.go, die für `Do` und
 * `merge_when_checks_succeed` in `MergePullRequestForm` (services/forms/repo_form.go); die Swagger-Seite liegt unter
 * /api/swagger (routers/web/web.go, nur mit `ENABLE_SWAGGER`, Standard an).
 */
export function skillMarkdown(forgejo: string): string {
  const host = new URL(forgejo).host;
  const api = `${forgejo}/api/v1`;
  return `---
name: forgejo
description: Work on the Forgejo instance at ${host} through its REST API: pull requests, reviews, merge, auto-merge, Actions and issues. Use when a task touches repositories, issues or pull requests on ${host}.
---

# Forgejo at ${host}

Every call goes to \`${api}\` with the token from the environment variable \`${TOKEN_VARIABLE}\`. Never print the
token, never put it into a URL, a file in a repository or a commit.

\`\`\`sh
curl -sS -H "Authorization: token $${TOKEN_VARIABLE}" "${api}/user"
\`\`\`

Calls that write send JSON: \`-X POST -H "Content-Type: application/json" -d '{…}'\`. The token acts as its owner:
Forgejo allows exactly what that person may do. \`{index}\` is the number of the pull request or issue.

## Pull requests

| What | Call |
|---|---|
| List open ones | \`GET /repos/{owner}/{repo}/pulls?state=open\` |
| One pull request | \`GET /repos/{owner}/{repo}/pulls/{index}\` (\`mergeable\`, \`head.sha\`) |
| Changed files, diff | \`GET /repos/{owner}/{repo}/pulls/{index}/files\`, \`GET /repos/{owner}/{repo}/pulls/{index}.diff\` |
| Checks of the head | \`GET /repos/{owner}/{repo}/commits/{sha}/status\` |
| Comment | \`POST /repos/{owner}/{repo}/issues/{index}/comments\` with \`{"body": "…"}\` |
| Reviews | \`GET /repos/{owner}/{repo}/pulls/{index}/reviews\` |
| Review | \`POST /repos/{owner}/{repo}/pulls/{index}/reviews\` with \`{"event": "APPROVED", "body": "…"}\`; \`event\` is \`APPROVED\`, \`REQUEST_CHANGES\` or \`COMMENT\` |
| Merge | \`POST /repos/{owner}/{repo}/pulls/{index}/merge\` with \`{"Do": "squash"}\`; \`Do\` is \`merge\`, \`rebase\`, \`rebase-merge\`, \`squash\` or \`fast-forward-only\` |
| Auto-merge | the same with \`"merge_when_checks_succeed": true\`: Forgejo merges once the required checks pass |
| Cancel auto-merge | \`DELETE /repos/{owner}/{repo}/pulls/{index}/merge\` |
| Update the branch | \`POST /repos/{owner}/{repo}/pulls/{index}/update?style=merge\` (or \`rebase\`) |

## Actions

| What | Call |
|---|---|
| Runs | \`GET /repos/{owner}/{repo}/actions/runs\` |
| Jobs of a run | \`GET /repos/{owner}/{repo}/actions/runs/{run_id}/jobs\` |
| Log of a job | \`GET /repos/{owner}/{repo}/actions/jobs/{job_id}/logs\` |
| Re-run, cancel | \`POST /repos/{owner}/{repo}/actions/runs/{run_id}/rerun\`, \`…/cancel\` |

## Issues

| What | Call |
|---|---|
| List | \`GET /repos/{owner}/{repo}/issues?type=issues&state=open\` |
| Open one | \`POST /repos/{owner}/{repo}/issues\` with \`{"title": "…", "body": "…"}\` |
| Comment | \`POST /repos/{owner}/{repo}/issues/{index}/comments\` with \`{"body": "…"}\` |

Everything else, with every parameter: ${forgejo}/api/swagger
`;
}

/** Wo forgejo-mcp heute entwickelt wird; codeberg.org/goern/forgejo-mcp ist laut dessen README nur noch ein Spiegel */
export const MCP_SERVER_URL = "https://git.b4mad.industries/agentic-forges/forgejo-mcp";

/** Platzhalter für das Token in der MCP-Konfiguration; die Person setzt ihr Token selbst ein */
export const TOKEN_PLACEHOLDER = "<your token>";

/**
 * Konfiguration für forgejo-mcp im Modus stdio, wie im README des Projekts („Configure Your AI Assistant“): Befehl
 * `forgejo-mcp` mit `--transport stdio --url …`, das Token in `FORGEJO_ACCESS_TOKEN`
 */
export function mcpConfig(forgejo: string): string {
  const config = {
    mcpServers: {
      forgejo: {
        command: "forgejo-mcp",
        args: ["--transport", "stdio", "--url", forgejo],
        env: { FORGEJO_ACCESS_TOKEN: TOKEN_PLACEHOLDER },
      },
    },
  };
  return JSON.stringify(config, null, 2);
}

/**
 * forgejo-mcp im Modus HTTP für mehrere Clients: ohne eigenes Token, jeder Client schickt seins im Header
 * `Authorization: token …` (README des Projekts, „Multi-tenant HTTP mode“)
 */
export function mcpHttpCommand(forgejo: string): string {
  return `forgejo-mcp --transport http --url ${forgejo}`;
}

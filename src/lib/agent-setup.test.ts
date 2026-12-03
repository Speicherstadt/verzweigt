import { describe, expect, test } from "vitest";
import { AGENT_SCOPES, mcpConfig, mcpHttpCommand, skillMarkdown, tokenFormUrl } from "./agent-setup.ts";

const FORGEJO = "https://forge.example.org";

describe("tokenFormUrl", () => {
  test("füllt Name, Zugriff und Scopes im Formular von Forgejo vor", () => {
    const url = new URL(tokenFormUrl(FORGEJO));
    expect(url.origin + url.pathname).toBe(`${FORGEJO}/user/settings/applications/tokens/new`);
    expect(url.searchParams.get("name")).toBe("agent");
    expect(url.searchParams.get("resource")).toBe("all");
    expect(url.searchParams.getAll("scope")).toEqual([...AGENT_SCOPES]);
  });

  test("empfiehlt keinen Admin-Scope", () => {
    expect(AGENT_SCOPES.filter((scope) => scope.endsWith(":admin"))).toEqual([]);
  });
});

describe("skillMarkdown", () => {
  const skill = skillMarkdown(FORGEJO);

  test("beginnt mit Frontmatter mit Name und Beschreibung", () => {
    expect(skill).toMatch(/^---\nname: forgejo\ndescription: .*forge\.example\.org.*\n---\n/);
  });

  test("nennt API, Header aus der Umgebung und die Swagger-Seite der Instanz", () => {
    expect(skill).toContain(`${FORGEJO}/api/v1`);
    expect(skill).toContain('-H "Authorization: token $FORGEJO_TOKEN"');
    expect(skill).toContain(`${FORGEJO}/api/swagger`);
  });

  test("nennt Kommentar, Review, Merge, Auto-Merge und Actions", () => {
    for (const part of [
      "/issues/{index}/comments",
      "/pulls/{index}/reviews",
      '"event": "APPROVED"',
      "/pulls/{index}/merge",
      "merge_when_checks_succeed",
      "/actions/runs",
    ])
      expect(skill).toContain(part);
  });
});

describe("mcpConfig", () => {
  test("startet forgejo-mcp über stdio mit der URL der Instanz und einem Platzhalter für das Token", () => {
    expect(JSON.parse(mcpConfig(FORGEJO))).toEqual({
      mcpServers: {
        forgejo: {
          command: "forgejo-mcp",
          args: ["--transport", "stdio", "--url", FORGEJO],
          env: { FORGEJO_ACCESS_TOKEN: "<your token>" },
        },
      },
    });
  });

  test("HTTP-Modus ohne Token im Befehl", () => {
    expect(mcpHttpCommand(FORGEJO)).toBe(`forgejo-mcp --transport http --url ${FORGEJO}`);
  });
});

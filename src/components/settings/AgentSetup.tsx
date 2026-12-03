import { useSuspenseQuery } from "@tanstack/react-query";
import { Download, ExternalLink } from "lucide-react";
import {
  AGENT_SCOPES,
  type AgentScope,
  MCP_SERVER_URL,
  mcpConfig,
  mcpHttpCommand,
  skillMarkdown,
  TOKEN_VARIABLE,
  tokenFormUrl,
} from "~/lib/agent-setup.ts";
import { m } from "~/paraglide/messages.js";
import { appInfoQuery } from "~/queries/index.ts";
import { CopyButton } from "../CloneButton.tsx";
import { buttonVariants } from "../ui/button.tsx";
import { SettingsPanel } from "./SettingsPanel.tsx";

const SCOPE_TEXT: Record<AgentScope, () => string> = {
  "write:repository": m.agents_scope_repository,
  "write:issue": m.agents_scope_issue,
  "read:user": m.agents_scope_user,
};

/**
 * „Agenten verbinden“: Token in Forgejo anlegen, Skill für Agenten mit Shell, MCP-Server für die übrigen
 * (ARCHITECTURE.md, Agenten verbinden). Nur Text aus der URL der Instanz; ein Token sieht Verzweigt nie.
 */
export function AgentSetup() {
  const { data: app } = useSuspenseQuery(appInfoQuery());
  const skill = skillMarkdown(app.forgejoUrl);
  return (
    <>
      <p className="text-muted-foreground">{m.agents_intro()}</p>
      <SettingsPanel title={m.agents_token_title()} description={m.agents_token_text()}>
        <div className="flex flex-col gap-4 p-4">
          <ul className="flex flex-col gap-2">
            {AGENT_SCOPES.map((scope) => (
              <li key={scope} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <code className="font-code font-medium">{scope}</code>
                <span className="text-muted-foreground">{SCOPE_TEXT[scope]()}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">{m.agents_token_keep({ variable: TOKEN_VARIABLE })}</p>
          <div>
            <a href={tokenFormUrl(app.forgejoUrl)} className={buttonVariants({ size: "sm" })}>
              <ExternalLink aria-hidden="true" />
              {m.agents_token_create()}
            </a>
          </div>
        </div>
      </SettingsPanel>
      <SettingsPanel
        title={m.agents_skill_title()}
        description={m.agents_skill_text()}
        actions={
          <div className="flex items-center gap-1.5">
            <CopyButton text={() => skill} label={m.agents_skill_copy()} />
            <a
              href={`data:text/markdown;charset=utf-8,${encodeURIComponent(skill)}`}
              download="SKILL.md"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Download aria-hidden="true" />
              {m.agents_skill_download()}
            </a>
          </div>
        }
      >
        <div className="p-4">
          <Snippet text={skill} />
        </div>
      </SettingsPanel>
      <McpPanel forgejo={app.forgejoUrl} />
    </>
  );
}

function McpPanel({ forgejo }: { forgejo: string }) {
  const config = mcpConfig(forgejo);
  return (
    <SettingsPanel
      title={m.agents_mcp_title()}
      description={m.agents_mcp_text()}
      actions={<CopyButton text={() => config} label={m.agents_mcp_copy()} />}
    >
      <div className="flex flex-col gap-3 p-4">
        <Snippet text={config} />
        <p className="text-muted-foreground">{m.agents_mcp_http()}</p>
        <Snippet text={mcpHttpCommand(forgejo)} />
        <a
          href={MCP_SERVER_URL}
          className="flex items-center gap-1.5 self-start font-medium text-accent hover:underline"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          {m.agents_mcp_project()}
        </a>
      </div>
    </SettingsPanel>
  );
}

/** Text zum Kopieren, umbrochen statt quer zu scrollen */
function Snippet({ text }: { text: string }) {
  return (
    <pre className="rounded-md border border-border bg-muted p-3 font-code text-xs break-words whitespace-pre-wrap">
      {text}
    </pre>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { AgentSetup } from "~/components/settings/AgentSetup.tsx";
import { pageTitle } from "~/lib/title.ts";
import { m } from "~/paraglide/messages.js";

/** „Agenten verbinden“: Token, Skill und MCP-Konfiguration für Coding-Agenten; nur Text, kein Aufruf an Forgejo */
export const Route = createFileRoute("/user/settings/agents")({
  head: () => pageTitle(m.agents_title(), m.user_settings_title()),
  component: AgentsPage,
});

function AgentsPage() {
  return (
    <>
      <h2 className="text-lg font-semibold">{m.agents_title()}</h2>
      <AgentSetup />
    </>
  );
}

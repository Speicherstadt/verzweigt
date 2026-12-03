import {
  Bot,
  FolderSync,
  GitBranch,
  KeyRound,
  type LucideIcon,
  Settings,
  Tag,
  Users,
  Webhook,
  Workflow,
} from "lucide-react";
import { m } from "~/paraglide/messages.js";

type Section = { key: string; to: string; forgejo: string; label: () => string; icon: LucideIcon };

/**
 * Die Unterseiten der Einstellungen eines Repos, an einer Stelle: Navigation (SettingsNav), „In Forgejo öffnen“
 * (useForgejoPage) und die Reihenfolge. Eine neue Unterseite braucht hier einen Eintrag und eine Route unter
 * src/routes/$owner/$repo/settings/. `forgejo` ist der Pfad unter /settings im Forgejo-UI (routers/web/web.go);
 * Mirrors stehen dort auf der allgemeinen Seite.
 */
export const SETTINGS_SECTIONS = [
  { key: "general", to: "/$owner/$repo/settings", forgejo: "", label: m.settings_general, icon: Settings },
  {
    key: "collaboration",
    to: "/$owner/$repo/settings/collaboration",
    forgejo: "collaboration",
    label: m.settings_collaboration,
    icon: Users,
  },
  {
    key: "branches",
    to: "/$owner/$repo/settings/branches",
    forgejo: "branches",
    label: m.settings_branches,
    icon: GitBranch,
  },
  { key: "tags", to: "/$owner/$repo/settings/tags", forgejo: "tags", label: m.settings_tags, icon: Tag },
  { key: "hooks", to: "/$owner/$repo/settings/hooks", forgejo: "hooks", label: m.settings_hooks, icon: Webhook },
  { key: "keys", to: "/$owner/$repo/settings/keys", forgejo: "keys", label: m.settings_keys, icon: KeyRound },
  {
    key: "mirrors",
    to: "/$owner/$repo/settings/mirrors",
    forgejo: "",
    label: m.settings_mirrors,
    icon: FolderSync,
  },
  {
    key: "actions",
    to: "/$owner/$repo/settings/actions",
    forgejo: "actions",
    label: m.settings_actions,
    icon: Workflow,
  },
] as const satisfies readonly Section[];

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/**
 * Einstellungen einer Organisation und der angemeldeten Person, wie in Forgejo unter /org/{org}/settings und
 * /user/settings. Bisher Actions und, für die Person, „Agenten verbinden“ (dessen Gegenstück in Forgejo sind die
 * Tokens unter /user/settings/applications); Profil, Teams und Schlüssel kommen hier dazu (ROADMAP.md, Phase 6).
 */
export const ORG_SETTINGS_SECTIONS = [
  { key: "actions", to: "/org/$org/settings/actions", forgejo: "actions", label: m.settings_actions, icon: Workflow },
] as const satisfies readonly Section[];

export const USER_SETTINGS_SECTIONS = [
  { key: "actions", to: "/user/settings/actions", forgejo: "actions", label: m.settings_actions, icon: Workflow },
  { key: "agents", to: "/user/settings/agents", forgejo: "applications", label: m.settings_agents, icon: Bot },
] as const satisfies readonly Section[];

export type NavSection = Section;

import { GitBranch, KeyRound, type LucideIcon, Settings, Tag, Users } from "lucide-react";
import { m } from "~/paraglide/messages.js";

/**
 * Die Unterseiten der Einstellungen eines Repos, an einer Stelle: Navigation (SettingsNav), „In Forgejo öffnen“
 * (useForgejoPage) und die Reihenfolge. Eine neue Unterseite braucht hier einen Eintrag und eine Route unter
 * src/routes/$owner/$repo/settings/. `forgejo` ist der Pfad unter /settings im Forgejo-UI (routers/web/web.go).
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
  { key: "keys", to: "/$owner/$repo/settings/keys", forgejo: "keys", label: m.settings_keys, icon: KeyRound },
] as const satisfies readonly { key: string; to: string; forgejo: string; label: () => string; icon: LucideIcon }[];

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

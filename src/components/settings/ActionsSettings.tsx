import type { ActionsScope, ActionsSettings as Settings } from "~/lib/actions-settings.ts";
import type { Page } from "~/lib/forgejo-links.ts";
import { m } from "~/paraglide/messages.js";
import { OpenInForgejo } from "../OpenInForgejo.tsx";
import { ActionsRunners } from "./ActionsRunners.tsx";
import { ActionsSecrets } from "./ActionsSecrets.tsx";
import { ActionsVariables } from "./ActionsVariables.tsx";
import { SettingsPanel } from "./SettingsPanel.tsx";

/** Secrets, Variablen und Runner einer Ebene untereinander, wie unter /settings/actions im Forgejo-UI */
export function ActionsSettings({ scope, settings }: { scope: ActionsScope; settings: Settings }) {
  return (
    <>
      <ActionsSecrets scope={scope} secrets={settings.secrets} />
      <ActionsVariables scope={scope} variables={settings.variables} />
      <ActionsRunners scope={scope} runners={settings.runners} />
    </>
  );
}

/** Hinweis statt einer Seite, die über die API nicht geht, mit dem Weg zur selben Seite in Forgejo zum Bearbeiten */
export function SettingsNotice({ title, text, page }: { title: string; text: string; page: Page }) {
  return (
    <SettingsPanel title={title}>
      <div className="flex flex-wrap items-center gap-3 p-4">
        <p className="min-w-0 flex-1 text-muted-foreground">{text}</p>
        <OpenInForgejo page={page} label={m.edit_in_forgejo()} />
      </div>
    </SettingsPanel>
  );
}

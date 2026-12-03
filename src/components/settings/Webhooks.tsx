import { Webhook as WebhookIcon } from "lucide-react";
import { useState } from "react";
import type { Page } from "~/lib/forgejo-links.ts";
import { canTestHooks, eventMode, type HookScope, hookScopeKey, type Webhook } from "~/lib/webhooks.ts";
import { m } from "~/paraglide/messages.js";
import { deleteWebhook, testWebhook } from "~/server/fns/webhooks.ts";
import { EmptyState } from "../EmptyState.tsx";
import { OpenInForgejo } from "../OpenInForgejo.tsx";
import { Badge } from "../ui/badge.tsx";
import { Button } from "../ui/button.tsx";
import { ConfirmButton, SettingsPanel } from "./SettingsPanel.tsx";
import { useScopedAction } from "./use-settings-action.ts";
import { WebhookForm } from "./WebhookForm.tsx";

function eventsSummary(hook: Webhook): string {
  const mode = eventMode(hook.events);
  if (mode === "push") return m.hooks_mode_push_short();
  if (mode === "all") return m.hooks_mode_all_short();
  return m.hooks_events_count({ count: hook.events.length });
}

/** Die Seite eines Hooks im Forgejo-UI: /{owner}/{repo}/settings/hooks/{id} oder /org/{org}/settings/hooks/{id} */
const forgejoHookPage = (scope: HookScope, id: number): Page =>
  scope.kind === "repo"
    ? { kind: "settings", owner: scope.owner, repo: scope.repo, section: `hooks/${id}` }
    : { kind: "org-settings", org: scope.org, section: `hooks/${id}` };

/**
 * Webhooks eines Repos oder einer Organisation: Liste, anlegen, bearbeiten (in der Zeile), testen (nur am Repo,
 * canTestHooks), löschen. Andere Arten als Forgejo und Gitea (Slack, Matrix …) und Hooks für alle Ereignisse öffnen
 * zum Bearbeiten Forgejo (webhookEditable). Den Verlauf der Zustellungen hat nur das Forgejo-UI (…/settings/hooks/{id}),
 * die API liefert ihn nicht.
 */
export function Webhooks({ scope, hooks }: { scope: HookScope; hooks: Webhook[] }) {
  // 0 legt einen neuen an, sonst die ID des Hooks, der gerade bearbeitet wird
  const [editing, setEditing] = useState<number | null>(null);
  const keys = [hookScopeKey(scope)];
  const remove = useScopedAction(keys, (id: number) => deleteWebhook({ data: { scope, id } }));
  const test = useScopedAction(keys, (id: number) => testWebhook({ data: { scope, id } }));
  const adding = editing === 0;
  const error = remove.error ?? test.error;
  return (
    <SettingsPanel
      title={m.settings_hooks()}
      description={scope.kind === "org" ? m.hooks_text_org() : m.hooks_text()}
      actions={
        adding ? null : (
          <Button size="sm" onClick={() => setEditing(0)}>
            {m.hooks_add()}
          </Button>
        )
      }
    >
      {adding ? (
        <div className="border-b border-border">
          <WebhookForm scope={scope} hook={null} onClose={() => setEditing(null)} />
        </div>
      ) : null}
      {hooks.length === 0 && !adding ? (
        <EmptyState icon={<WebhookIcon />} title={m.hooks_empty()} />
      ) : (
        <ul aria-label={m.settings_hooks()} className="divide-y divide-border">
          {hooks.map((hook) =>
            editing === hook.id ? (
              <li key={hook.id}>
                <WebhookForm scope={scope} hook={hook} onClose={() => setEditing(null)} />
              </li>
            ) : (
              <li key={hook.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate font-code font-medium">{hook.url}</span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge>{hook.type}</Badge>
                    <Badge>{eventsSummary(hook)}</Badge>
                    {hook.branchFilter && hook.branchFilter !== "*" ? (
                      <Badge>{m.hooks_branches_short({ filter: hook.branchFilter })}</Badge>
                    ) : null}
                    {hook.active ? null : <Badge variant="warning">{m.hooks_inactive()}</Badge>}
                    {test.done && test.mutation.variables === hook.id ? (
                      <span role="status" className="text-xs text-muted-foreground">
                        {m.hooks_test_sent()}
                      </span>
                    ) : null}
                  </span>
                </span>
                {canTestHooks(scope) ? (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={m.hooks_test_named({ url: hook.url })}
                    disabled={test.mutation.isPending}
                    onClick={() => test.mutation.mutate(hook.id)}
                  >
                    {m.hooks_test()}
                  </Button>
                ) : null}
                {hook.editable ? (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={m.settings_edit_named({ name: hook.url })}
                    onClick={() => setEditing(hook.id)}
                  >
                    {m.settings_edit()}
                  </Button>
                ) : (
                  <OpenInForgejo
                    page={forgejoHookPage(scope, hook.id)}
                    label={m.edit_in_forgejo()}
                    aria-label={m.edit_in_forgejo_named({ name: hook.url })}
                  />
                )}
                <ConfirmButton
                  title={m.hooks_remove_title()}
                  text={m.hooks_remove_text({ url: hook.url })}
                  confirmLabel={m.settings_delete()}
                  aria-label={m.settings_delete_named({ name: hook.url })}
                  disabled={remove.mutation.isPending}
                  onConfirm={() => remove.mutation.mutate(hook.id)}
                >
                  {m.settings_delete()}
                </ConfirmButton>
              </li>
            ),
          )}
        </ul>
      )}
      {error ? (
        <p role="alert" className="border-t border-border px-4 py-2.5 text-deleted-foreground">
          {error}
        </p>
      ) : null}
    </SettingsPanel>
  );
}

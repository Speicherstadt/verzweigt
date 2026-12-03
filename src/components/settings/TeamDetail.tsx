import { useNavigate } from "@tanstack/react-router";
import { orgKey, TEAM_UNITS, type Team, type TeamInput, teamInputOf } from "~/lib/org.ts";
import { m } from "~/paraglide/messages.js";
import { removeTeam, saveTeam } from "~/server/fns/org.ts";
import { Badge } from "../ui/badge.tsx";
import { permissionLabel } from "./OrgTeams.tsx";
import { ConfirmButton, SettingsPanel } from "./SettingsPanel.tsx";
import { ACCESS_LABEL, TeamForm, UNIT_LABEL } from "./TeamForm.tsx";
import { useScopedAction } from "./use-settings-action.ts";

/**
 * Einstellungen eines Teams: Owner bearbeiten und löschen es, außer dem Team „Owners“ (editTeam in
 * src/server/org-calls.ts); alle anderen sehen Recht und Bereiche lesend
 */
export function TeamSettings({ org, team, canEdit }: { org: string; team: Team; canEdit: boolean }) {
  if (!canEdit || team.owners) return <TeamSummaryPanel team={team} />;
  return (
    <>
      <EditTeam org={org} team={team} />
      <DeleteTeam org={org} team={team} />
    </>
  );
}

function EditTeam({ org, team }: { org: string; team: Team }) {
  const navigate = useNavigate();
  const save = useScopedAction(
    [orgKey(org, "teams")],
    (input: TeamInput) => saveTeam({ data: { org, id: team.id, input } }),
    (_data, input) =>
      input.name !== team.name
        ? navigate({ to: "/org/$org/settings/teams/$team", params: { org, team: input.name }, replace: true })
        : undefined,
  );
  return (
    <SettingsPanel title={m.team_settings()}>
      <TeamForm
        saved={teamInputOf(team)}
        submitLabel={m.settings_save()}
        pending={save.mutation.isPending}
        error={save.error}
        done={save.done}
        onSubmit={(input) => save.mutation.mutate(input)}
      />
    </SettingsPanel>
  );
}

/** Recht und Bereiche lesend; beim Team „Owners“ mit dem Hinweis, dass es alles darf */
function TeamSummaryPanel({ team }: { team: Team }) {
  return (
    <SettingsPanel title={m.team_settings()} description={team.owners ? m.team_owners_text() : undefined}>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap gap-2">
          <Badge>{permissionLabel(team.permission)}</Badge>
          {team.allRepos ? <Badge>{m.settings_team_all_repos()}</Badge> : null}
          {team.canCreateRepos ? <Badge>{m.team_create_repos()}</Badge> : null}
        </div>
        {team.admin ? null : (
          <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {TEAM_UNITS.map((unit) => (
              <div key={unit} className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{UNIT_LABEL[unit]()}</dt>
                <dd>{ACCESS_LABEL[team.units[unit]]()}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </SettingsPanel>
  );
}

function DeleteTeam({ org, team }: { org: string; team: Team }) {
  const navigate = useNavigate();
  const remove = useScopedAction(
    [orgKey(org, "teams")],
    () => removeTeam({ data: { id: team.id } }),
    () => navigate({ to: "/org/$org/settings/teams", params: { org } }),
  );
  return (
    <SettingsPanel title={m.settings_danger()} tone="danger">
      <div className="flex flex-wrap items-center gap-3 p-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="font-medium">{m.team_delete()}</h4>
          <p className="text-muted-foreground">{m.team_delete_text()}</p>
          {remove.error ? (
            <p role="alert" className="text-deleted-foreground">
              {remove.error}
            </p>
          ) : null}
        </div>
        <ConfirmButton
          title={m.team_delete_title({ team: team.name })}
          text={m.team_delete_text()}
          confirmLabel={m.settings_delete()}
          disabled={remove.mutation.isPending}
          onConfirm={() => remove.mutation.mutate()}
        >
          {m.team_delete()}
        </ConfirmButton>
      </div>
    </SettingsPanel>
  );
}

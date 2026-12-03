import { Link, useNavigate } from "@tanstack/react-router";
import { UsersRound } from "lucide-react";
import { newTeamInput, type OrgRole, orgKey, type TeamInput, type TeamSummary } from "~/lib/org.ts";
import { m } from "~/paraglide/messages.js";
import { saveTeam } from "~/server/fns/org.ts";
import { EmptyState } from "../EmptyState.tsx";
import { Badge } from "../ui/badge.tsx";
import { SettingsPanel } from "./SettingsPanel.tsx";
import { TeamForm } from "./TeamForm.tsx";
import { useScopedAction } from "./use-settings-action.ts";

/** Recht eines Teams als Text; unter Admin das kleinste Recht seiner Bereiche (permission in toTeam) */
export function permissionLabel(permission: string): string {
  if (permission === "owner") return m.org_owner();
  if (permission === "admin") return m.settings_permission_admin();
  if (permission === "write") return m.settings_permission_write();
  return permission === "read" ? m.settings_permission_read() : m.team_access_none();
}

/** Teams der Organisation; öffnen lassen sich die eigenen, für Owner alle, anlegen dürfen nur Owner */
export function OrgTeams({ org, teams, role }: { org: string; teams: TeamSummary[]; role: OrgRole }) {
  return (
    <>
      <SettingsPanel title={m.settings_teams()} description={m.org_teams_text()}>
        {teams.length === 0 ? (
          <EmptyState icon={<UsersRound />} title={m.org_teams_empty()} />
        ) : (
          <ul aria-label={m.settings_teams()} className="divide-y divide-border">
            {teams.map((team) => (
              <li key={team.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <span className="flex min-w-0 flex-1 flex-col">
                  {team.canOpen ? (
                    <Link
                      to="/org/$org/settings/teams/$team"
                      params={{ org, team: team.name }}
                      className="truncate font-medium hover:underline"
                    >
                      {team.name}
                    </Link>
                  ) : (
                    <span className="truncate font-medium">{team.name}</span>
                  )}
                  {team.description ? (
                    <span className="truncate text-xs text-muted-foreground">{team.description}</span>
                  ) : null}
                </span>
                <Badge>{permissionLabel(team.permission)}</Badge>
                {team.allRepos ? <Badge>{m.settings_team_all_repos()}</Badge> : null}
              </li>
            ))}
          </ul>
        )}
      </SettingsPanel>
      {role === "owner" ? <NewTeam org={org} /> : null}
    </>
  );
}

function NewTeam({ org }: { org: string }) {
  const navigate = useNavigate();
  const create = useScopedAction(
    [orgKey(org, "teams")],
    (input: TeamInput) => saveTeam({ data: { org, input } }),
    (_data, input) => navigate({ to: "/org/$org/settings/teams/$team", params: { org, team: input.name } }),
  );
  return (
    <SettingsPanel title={m.team_new()} description={m.team_new_text()}>
      <TeamForm
        saved={newTeamInput()}
        submitLabel={m.team_create()}
        pending={create.mutation.isPending}
        error={create.error}
        done={false}
        onSubmit={(input) => create.mutation.mutate(input)}
      />
    </SettingsPanel>
  );
}

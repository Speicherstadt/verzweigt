import { UsersRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import type { CollaborationPage } from "~/lib/settings-types.ts";
import { m } from "~/paraglide/messages.js";
import { setTeam } from "~/server/fns/access-actions.ts";
import { EmptyState } from "../EmptyState.tsx";
import { Badge } from "../ui/badge.tsx";
import { Button } from "../ui/button.tsx";
import { SelectField, TextField } from "../ui/field.tsx";
import { ConfirmButton, FormFooter, SettingsPanel } from "./SettingsPanel.tsx";
import { useSettingsAction } from "./use-settings-action.ts";

type RepoKey = { owner: string; repo: string };
type TeamsData = NonNullable<CollaborationPage["teams"]>;

/**
 * Teams der Organisation mit Zugriff auf das Repo. Das Recht gehört zum Team und wird in der Organisation geändert;
 * hinzufügen und entfernen darf ein Repo-Admin nur, wenn die Organisation es erlaubt (canChange).
 */
export function Teams({ repoKey, teams }: { repoKey: RepoKey; teams: TeamsData }) {
  const remove = useSettingsAction(repoKey, (team: string) => setTeam({ data: { ...repoKey, team, add: false } }));
  return (
    <SettingsPanel title={m.settings_teams()} description={m.settings_teams_text()}>
      {teams.list.length === 0 ? (
        <EmptyState icon={<UsersRound />} title={m.settings_teams_empty()} />
      ) : (
        <ul aria-label={m.settings_teams()} className="divide-y divide-border">
          {teams.list.map((team) => (
            <li key={team.name} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{team.name}</span>
                {team.description ? (
                  <span className="truncate text-xs text-muted-foreground">{team.description}</span>
                ) : null}
              </span>
              <Badge>{team.permission}</Badge>
              {team.allRepos ? <Badge>{m.settings_team_all_repos()}</Badge> : null}
              {teams.canChange && !team.allRepos ? (
                <ConfirmButton
                  title={m.settings_team_remove_title({ team: team.name })}
                  text={m.settings_team_remove_text()}
                  confirmLabel={m.settings_remove()}
                  aria-label={m.settings_remove_named({ name: team.name })}
                  disabled={remove.mutation.isPending}
                  onConfirm={() => remove.mutation.mutate(team.name)}
                >
                  {m.settings_remove()}
                </ConfirmButton>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {remove.error ? (
        <p role="alert" className="border-t border-border px-4 py-2.5 text-deleted-foreground">
          {remove.error}
        </p>
      ) : null}
      {teams.canChange ? <AddTeam repoKey={repoKey} available={teams.available} /> : null}
    </SettingsPanel>
  );
}

function AddTeam({ repoKey, available }: { repoKey: RepoKey; available: string[] }) {
  const [team, setTeamName] = useState("");
  const add = useSettingsAction(
    repoKey,
    (name: string) => setTeam({ data: { ...repoKey, team: name, add: true } }),
    () => setTeamName(""),
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (team.trim() && !add.mutation.isPending) add.mutation.mutate(team.trim());
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 border-t border-border p-4">
      <h4 className="font-medium">{m.settings_team_add()}</h4>
      {available.length > 0 ? (
        <SelectField
          label={m.settings_team()}
          className="max-w-xs"
          value={team}
          onChange={(event) => setTeamName(event.target.value)}
        >
          <option value="">{m.settings_team_choose()}</option>
          {available.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </SelectField>
      ) : (
        // Die Teams der Organisation sieht nur, wer Mitglied ist; dann bleibt der Name zum Eintippen
        <TextField
          label={m.settings_team()}
          className="max-w-xs"
          value={team}
          maxLength={255}
          autoComplete="off"
          onChange={(event) => setTeamName(event.target.value)}
        />
      )}
      <FormFooter error={add.error}>
        <Button type="submit" size="sm" disabled={!team.trim() || add.mutation.isPending}>
          {m.settings_team_add_action()}
        </Button>
      </FormFooter>
    </form>
  );
}

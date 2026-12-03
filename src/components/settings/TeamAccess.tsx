import { Link } from "@tanstack/react-router";
import { FolderGit2, Lock, Users } from "lucide-react";
import { type FormEvent, useState } from "react";
import { orgKey, type TeamPage } from "~/lib/org.ts";
import { m } from "~/paraglide/messages.js";
import { changeTeamMember, changeTeamRepo } from "~/server/fns/org.ts";
import { EmptyState } from "../EmptyState.tsx";
import { Button } from "../ui/button.tsx";
import { SelectField } from "../ui/field.tsx";
import { MemberName } from "./OrgMembers.tsx";
import { ConfirmButton, FormFooter, SettingsPanel } from "./SettingsPanel.tsx";
import { UserField } from "./UserField.tsx";
import { useScopedAction } from "./use-settings-action.ts";

/** Mitglieder und Repos ändern auch die Liste der Mitglieder der Organisation; beides lädt danach neu */
const keysOf = (org: string) => [orgKey(org, "teams"), orgKey(org, "members")] as const;

/**
 * Mitglieder eines Teams. Wer hinzukommt, ist danach Mitglied der Organisation (AddTeamMember in
 * routers/api/v1/org/team.go); den letzten Owner lässt Forgejo nicht gehen, Verzweigt bietet es dann gar nicht an.
 */
export function TeamMembers({ org, page, canEdit }: { org: string; page: TeamPage; canEdit: boolean }) {
  const id = page.team.id;
  const remove = useScopedAction(keysOf(org), (login: string) => changeTeamMember({ data: { id, login, add: false } }));
  const lastOwner = page.team.owners && page.members.length === 1;
  return (
    <SettingsPanel title={m.org_members()} description={m.team_members_text()}>
      {page.members.length === 0 ? (
        <EmptyState icon={<Users />} title={m.team_members_empty()} />
      ) : (
        <ul aria-label={m.org_members()} className="divide-y divide-border">
          {page.members.map((member) => (
            <li key={member.login} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <MemberName member={member} />
              {canEdit && !lastOwner ? (
                <ConfirmButton
                  title={m.team_member_remove_title({ login: member.login, team: page.team.name })}
                  text={m.team_member_remove_text()}
                  confirmLabel={m.settings_remove()}
                  aria-label={m.settings_remove_named({ name: member.login })}
                  disabled={remove.mutation.isPending}
                  onConfirm={() => remove.mutation.mutate(member.login)}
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
      {canEdit ? <AddMember org={org} id={id} /> : null}
    </SettingsPanel>
  );
}

function AddMember({ org, id }: { org: string; id: number }) {
  const [login, setLogin] = useState("");
  const add = useScopedAction(
    keysOf(org),
    (name: string) => changeTeamMember({ data: { id, login: name, add: true } }),
    () => setLogin(""),
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (login.trim() && !add.mutation.isPending) add.mutation.mutate(login.trim());
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 border-t border-border p-4">
      <h4 className="font-medium">{m.team_member_add()}</h4>
      <UserField label={m.settings_username()} className="max-w-xs" value={login} onChange={setLogin} />
      <FormFooter error={add.error}>
        <Button type="submit" size="sm" disabled={!login.trim() || add.mutation.isPending}>
          {m.team_member_add_action()}
        </Button>
      </FormFooter>
    </form>
  );
}

/** Repos des Teams; mit „alle Repos“ verwaltet Forgejo die Liste selbst, hinzufügen und entfernen gibt es dann nicht */
export function TeamRepos({ org, page, canEdit }: { org: string; page: TeamPage; canEdit: boolean }) {
  const id = page.team.id;
  const editable = canEdit && !page.team.allRepos;
  const remove = useScopedAction(keysOf(org), (repo: string) =>
    changeTeamRepo({ data: { id, org, repo, add: false } }),
  );
  return (
    <SettingsPanel
      title={m.team_repos()}
      description={page.team.allRepos ? m.team_repos_all_text() : m.team_repos_text()}
    >
      {page.repos.length === 0 ? (
        <EmptyState icon={<FolderGit2 />} title={m.team_repos_empty()} />
      ) : (
        <ul aria-label={m.team_repos()} className="divide-y divide-border">
          {page.repos.map((repo) => (
            <li key={repo.name} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-1.5">
                  <Link
                    to="/$owner/$repo"
                    params={{ owner: org, repo: repo.name }}
                    className="truncate font-medium hover:underline"
                  >
                    {repo.name}
                  </Link>
                  {repo.private ? (
                    <Lock aria-label={m.repo_private()} className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : null}
                </span>
                {repo.description ? (
                  <span className="truncate text-xs text-muted-foreground">{repo.description}</span>
                ) : null}
              </span>
              {editable ? (
                <ConfirmButton
                  title={m.team_repo_remove_title({ repo: repo.name, team: page.team.name })}
                  text={m.team_repo_remove_text()}
                  confirmLabel={m.settings_remove()}
                  aria-label={m.settings_remove_named({ name: repo.name })}
                  disabled={remove.mutation.isPending}
                  onConfirm={() => remove.mutation.mutate(repo.name)}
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
      {editable && page.addableRepos.length > 0 ? <AddRepo org={org} id={id} repos={page.addableRepos} /> : null}
    </SettingsPanel>
  );
}

function AddRepo({ org, id, repos }: { org: string; id: number; repos: string[] }) {
  const [repo, setRepo] = useState("");
  const add = useScopedAction(
    keysOf(org),
    (name: string) => changeTeamRepo({ data: { id, org, repo: name, add: true } }),
    () => setRepo(""),
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (repo && !add.mutation.isPending) add.mutation.mutate(repo);
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 border-t border-border p-4">
      <h4 className="font-medium">{m.team_repo_add()}</h4>
      <SelectField
        label={m.team_repo()}
        className="max-w-xs"
        value={repo}
        onChange={(event) => setRepo(event.target.value)}
      >
        <option value="">{m.team_repo_choose()}</option>
        {repos.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </SelectField>
      <FormFooter error={add.error}>
        <Button type="submit" size="sm" disabled={!repo || add.mutation.isPending}>
          {m.team_repo_add_action()}
        </Button>
      </FormFooter>
    </form>
  );
}

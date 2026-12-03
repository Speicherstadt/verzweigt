import { Link } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { type MembersPage, type OrgRole, orgKey } from "~/lib/org.ts";
import { m } from "~/paraglide/messages.js";
import { removeOrgMember, setOwnMembershipPublic } from "~/server/fns/org.ts";
import { Avatar } from "../Avatar.tsx";
import { EmptyState } from "../EmptyState.tsx";
import { Badge } from "../ui/badge.tsx";
import { Button } from "../ui/button.tsx";
import { ConfirmButton, SettingsPanel } from "./SettingsPanel.tsx";
import { useScopedAction } from "./use-settings-action.ts";

/**
 * Mitglieder der Organisation. Sichtbar machen oder verbergen kann jede Person nur die eigene Mitgliedschaft, auch
 * Owner (PublicizeMember in routers/api/v1/org/member.go); entfernen dürfen nur Owner, sich selbst nicht hier: Austreten
 * kennt die API nicht, es bleibt bei Forgejo. Neue Mitglieder kommen über ein Team.
 */
export function OrgMembers({
  org,
  page,
  role,
  viewer,
}: {
  org: string;
  page: MembersPage;
  role: OrgRole;
  viewer: string;
}) {
  const keys = [orgKey(org, "members")] as const;
  const visibility = useScopedAction(keys, (visible: boolean) =>
    setOwnMembershipPublic({ data: { org, public: visible } }),
  );
  const remove = useScopedAction(keys, (login: string) => removeOrgMember({ data: { org, login } }));
  const pending = visibility.mutation.isPending || remove.mutation.isPending;
  const error = visibility.error ?? remove.error;
  return (
    <SettingsPanel
      title={m.org_members()}
      description={
        page.total > page.members.length
          ? m.org_members_partial({ shown: page.members.length, total: page.total })
          : m.org_members_text()
      }
    >
      {page.members.length === 0 ? (
        <EmptyState icon={<Users />} title={m.org_members_empty()} />
      ) : (
        <ul aria-label={m.org_members()} className="divide-y divide-border">
          {page.members.map((member) => {
            const self = member.login.toLowerCase() === viewer.toLowerCase();
            return (
              <li key={member.login} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <MemberName member={member} />
                {member.owner ? <Badge variant="accent">{m.org_owner()}</Badge> : null}
                <Badge>{member.public ? m.org_member_public() : m.org_member_private()}</Badge>
                {self ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() => visibility.mutation.mutate(!member.public)}
                  >
                    {member.public ? m.org_member_conceal() : m.org_member_publicize()}
                  </Button>
                ) : role === "owner" ? (
                  <ConfirmButton
                    title={m.org_member_remove_title({ login: member.login })}
                    text={m.org_member_remove_text()}
                    confirmLabel={m.settings_remove()}
                    aria-label={m.settings_remove_named({ name: member.login })}
                    disabled={pending}
                    onConfirm={() => remove.mutation.mutate(member.login)}
                  >
                    {m.settings_remove()}
                  </ConfirmButton>
                ) : null}
              </li>
            );
          })}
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

/** Avatar, Login mit Link aufs Profil und voller Name; auch für Mitglieder eines Teams */
export function MemberName({ member }: { member: { login: string; fullName: string; avatar: string } }) {
  return (
    <>
      <Avatar src={member.avatar} name={member.login} size={28} />
      <span className="flex min-w-0 flex-1 flex-col">
        <Link to="/$owner" params={{ owner: member.login }} className="truncate font-medium hover:underline">
          {member.login}
        </Link>
        {member.fullName ? <span className="truncate text-xs text-muted-foreground">{member.fullName}</span> : null}
      </span>
    </>
  );
}

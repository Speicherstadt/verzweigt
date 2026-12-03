import type { Forgejo } from "./forgejo.ts";
import { client, SEED } from "./seed.ts";
import { OPERATIONS } from "./seed-operations.ts";

/**
 * Ein Team mit Mitglied in workshop (e2e/seed-operations.ts, Owner alice), damit die axe-Prüfung Mitglieder, Teams und
 * eine Teamseite mit Inhalt sieht; ohne Repo, damit Listen der Repos von alice gleich bleiben. Tests, die etwas
 * ändern, legen eigene Organisationen an (e2e/settings-org.spec.ts).
 */
export const ORGS = { team: "reviewers" } as const;

export async function seedOrgs(forgejo: Forgejo): Promise<void> {
  const api = client(forgejo);
  const org = OPERATIONS.org;
  const search = await api<{ data: { id: number; name: string }[] }>("GET", `/orgs/${org}/teams/search?q=${ORGS.team}`);
  const found = search.data.find((team) => team.name === ORGS.team)?.id;
  const id =
    found ??
    (
      await api<{ id: number }>("POST", `/orgs/${org}/teams`, {
        name: ORGS.team,
        description: "Review pull requests",
        permission: "read",
        units_map: { "repo.code": "read", "repo.issues": "write", "repo.pulls": "write" },
      })
    ).id;
  await api("PUT", `/teams/${id}/members/${SEED.user}`);
}

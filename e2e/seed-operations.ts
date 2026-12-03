import type { Forgejo } from "./forgejo.ts";
import { client, SEED } from "./seed.ts";
import { SETTINGS } from "./seed-settings.ts";

/**
 * Testdaten für Webhooks, Mirrors und Actions-Einstellungen, die die axe-Prüfung mit Inhalt sehen soll: ein Webhook
 * an acme/governance (Ziel unter example.org; er löst nur bei Push aus, und niemand pusht dorthin) und ein Push-Mirror
 * auf ein Repo derselben Instanz, das es nicht gibt (er gleicht nur von Hand ab; Adressen, die Forgejo nicht auflösen
 * kann, lehnt es ab), ein Secret und eine Variable an alice/dotfiles, bei alice selbst und in der Organisation
 * workshop, deren Owner alice ist. Tests, die etwas ändern, legen eigene Repos und Organisationen an.
 */
export const OPERATIONS = {
  org: "workshop",
  hookUrl: "https://example.org/hooks/governance",
  mirrorAddress: "http://localhost:3000/acme/governance-copy.git",
  secret: "DEPLOY_TOKEN",
  variable: "REGION",
} as const;

export async function seedOperations(forgejo: Forgejo): Promise<void> {
  const api = client(forgejo);
  const found = (path: string) =>
    api("GET", path).then(
      () => true,
      () => false,
    );
  // Die Variable der Organisation kommt zuletzt; gibt es sie, ist alles angelegt
  if (await found(`/orgs/${OPERATIONS.org}/actions/variables/${OPERATIONS.variable}`)) return;
  const governance = `/repos/${SEED.org}/${SETTINGS.repo}`;
  const hooks = await api<{ url: string }[]>("GET", `${governance}/hooks`);
  if (!hooks.some((hook) => hook.url === OPERATIONS.hookUrl)) {
    await api("POST", `${governance}/hooks`, {
      type: "forgejo",
      config: { url: OPERATIONS.hookUrl, content_type: "json" },
      events: ["push"],
      active: true,
    });
  }
  const mirrors = await api<unknown[]>("GET", `${governance}/push_mirrors`);
  if (mirrors.length === 0) {
    await api("POST", `${governance}/push_mirrors`, {
      remote_address: OPERATIONS.mirrorAddress,
      interval: "0",
      sync_on_commit: false,
    });
  }
  const alice = client(forgejo, SEED.user);
  await actionsValues(api, `/repos/${SEED.user}/${SEED.userRepo}/actions`);
  await actionsValues(alice, "/user/actions");
  if (!(await found(`/orgs/${OPERATIONS.org}`)))
    await api("POST", `/admin/users/${SEED.user}/orgs`, { username: OPERATIONS.org, visibility: "private" });
  await actionsValues(api, `/orgs/${OPERATIONS.org}/actions`);
}

async function actionsValues(api: ReturnType<typeof client>, base: string) {
  await api("PUT", `${base}/secrets/${OPERATIONS.secret}`, { data: "seeded" });
  // Nach einem abgebrochenen Lauf gibt es die Variable schon: dann ändern statt anlegen
  const variable = `${base}/variables/${OPERATIONS.variable}`;
  await api("POST", variable, { value: "eu-central" }).catch(() => api("PUT", variable, { value: "eu-central" }));
}

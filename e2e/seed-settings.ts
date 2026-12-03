import { generateKeyPairSync } from "node:crypto";
import type { Forgejo } from "./forgejo.ts";
import { type Api, client, SEED } from "./seed.ts";

/**
 * Ein Repo der Organisation, in dem alice Admin ist, für die Einstellungen ohne Änderungen (axe): mit Mitarbeiterin,
 * Regel für geschützte Branches, geschütztem Tag und Deploy Key. Tests, die etwas ändern, legen eigene Repos an.
 */
export const SETTINGS = {
  repo: "governance",
  rule: "main",
  tagPattern: "v*",
  keyTitle: "Deploy server",
} as const;

/** Ein neuer öffentlicher Ed25519-Schlüssel im Format von OpenSSH („ssh-ed25519 AAAA…“), wie Forgejo ihn erwartet */
export function sshPublicKey(): string {
  const { publicKey } = generateKeyPairSync("ed25519");
  const raw = Buffer.from(publicKey.export({ format: "jwk" }).x ?? "", "base64url");
  const field = (bytes: Buffer) => Buffer.concat([Buffer.from([0, 0, 0, bytes.length]), bytes]);
  return `ssh-ed25519 ${Buffer.concat([field(Buffer.from("ssh-ed25519")), field(raw)]).toString("base64")}`;
}

export async function seedSettings(forgejo: Forgejo): Promise<void> {
  const api = client(forgejo);
  const repo = `/repos/${SEED.org}/${SETTINGS.repo}`;
  const exists = await api("GET", repo).then(
    () => true,
    () => false,
  );
  if (exists) return;
  await api("POST", `/orgs/${SEED.org}/repos`, {
    name: SETTINGS.repo,
    description: "Settings for the access tests",
    auto_init: true,
    readme: "Default",
  });
  await api("PUT", `${repo}/collaborators/${SEED.user}`, { permission: "admin" });
  await api("POST", `${repo}/branch_protections`, { rule_name: SETTINGS.rule, required_approvals: 1 });
  await api("POST", `${repo}/tag_protections`, { name_pattern: SETTINGS.tagPattern, whitelist_usernames: [SEED.user] });
  await api("POST", `${repo}/keys`, { title: SETTINGS.keyTitle, key: sshPublicKey(), read_only: true });
}

/**
 * Ein neues privates Repo von alice mit README, für Tests, die etwas ändern; privat, damit die Liste von Erkunden
 * (e2e/browse.spec.ts) nach vielen Läufen nicht voller Test-Repos ist
 */
export async function aliceRepo(admin: Api, prefix: string): Promise<string> {
  const name = `${prefix}-${Date.now()}`;
  await admin("POST", `/admin/users/${SEED.user}/repos`, { name, auto_init: true, readme: "Default", private: true });
  return name;
}

export const OTHER_PASSWORD = "other-Passw0rd-e2e";

/** Eine weitere Person; Forgejo verlangt Passwort und E-Mail */
export async function createUser(admin: Api, prefix: string): Promise<string> {
  const username = `${prefix}-${Date.now()}`;
  await admin("POST", "/admin/users", {
    username,
    email: `${username}@example.org`,
    password: OTHER_PASSWORD,
    must_change_password: false,
  });
  return username;
}

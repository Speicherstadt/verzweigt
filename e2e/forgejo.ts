import { execFileSync } from "node:child_process";
import { FORGEJO_VERSION } from "./forgejo-version.ts";

/**
 * Startet ein echtes Forgejo als Container für die E2E-Tests (keine Mocks der API). SQLite, keine Mails, Anmelden
 * ohne Registrierung; ALLOW_LOCALNETWORKS und ALLOW_UNENCRYPTED erlauben den Mirror eines Repos derselben Instanz (e2e/seed.ts).
 */

export const CONTAINER = "verzweigt-e2e-forgejo";
export const ADMIN = { username: "forgejo-admin", password: "verzweigt-e2e-Passw0rd", email: "admin@example.org" };

export type Forgejo = { url: string; token: string };

const docker = (...args: string[]) => execFileSync("docker", args, { encoding: "utf8" }).trim();

function running(): boolean {
  try {
    return docker("inspect", "-f", "{{.State.Running}}", CONTAINER) === "true";
  } catch {
    return false;
  }
}

async function waitForHealth(url: string, timeoutMs = 120_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${url}/api/healthz`);
      if (response.ok) return;
    } catch {
      // noch nicht bereit
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Forgejo at ${url} did not become healthy`);
}

/** Startet den Container, falls er nicht läuft, und wartet, bis Forgejo antwortet */
export async function startForgejo(port: number): Promise<string> {
  const url = `http://localhost:${port}`;
  if (!running()) {
    try {
      docker("rm", "-f", CONTAINER);
    } catch {
      // gab es nicht
    }
    docker(
      "run",
      "-d",
      "--name",
      CONTAINER,
      "-p",
      `${port}:3000`,
      "-e",
      "FORGEJO__security__INSTALL_LOCK=true",
      "-e",
      "FORGEJO__database__DB_TYPE=sqlite3",
      "-e",
      `FORGEJO__server__ROOT_URL=${url}/`,
      "-e",
      "FORGEJO__service__DISABLE_REGISTRATION=true",
      "-e",
      "FORGEJO__migrations__ALLOW_LOCALNETWORKS=true",
      "-e",
      "FORGEJO__migrations__ALLOW_UNENCRYPTED=true",
      "-e",
      "FORGEJO__repository__ENABLE_PUSH_CREATE_USER=true",
      "-e",
      "FORGEJO__api__MAX_RESPONSE_ITEMS=100",
      "-e",
      "FORGEJO__log__LEVEL=Warn",
      `codeberg.org/forgejo/forgejo:${FORGEJO_VERSION}`,
    );
  }
  await waitForHealth(url);
  return url;
}

/** Legt den Administrator an, falls es ihn noch nicht gibt */
function ensureAdmin(): void {
  try {
    docker(
      "exec",
      "-u",
      "git",
      CONTAINER,
      "forgejo",
      "admin",
      "user",
      "create",
      "--admin",
      "--username",
      ADMIN.username,
      "--password",
      ADMIN.password,
      "--email",
      ADMIN.email,
      "--must-change-password=false",
    );
  } catch (error) {
    const { stdout = "", stderr = "", message = "" } = error as { stdout?: string; stderr?: string; message?: string };
    if (!`${stdout}${stderr}${message}`.includes("already exists")) throw error;
  }
}

/** Neues Token des Administrators mit den angegebenen Rechten */
export async function createToken(url: string, scopes: string[]): Promise<string> {
  ensureAdmin();
  const basic = Buffer.from(`${ADMIN.username}:${ADMIN.password}`).toString("base64");
  const response = await fetch(`${url}/api/v1/users/${ADMIN.username}/tokens`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: `e2e-${scopes.join("-")}-${Date.now()}`, scopes }),
  });
  if (!response.ok) throw new Error(`Token: ${response.status} ${await response.text()}`);
  const { sha1 } = (await response.json()) as { sha1: string };
  return sha1;
}

/** Token mit allen Rechten, für die Testdaten */
export const adminToken = (url: string) => createToken(url, ["all"]);

/** Token nur für POST /markdown (FORGEJO_RENDER_TOKEN) */
export const renderToken = (url: string) => createToken(url, ["read:misc"]);

export function stopForgejo(): void {
  try {
    docker("rm", "-f", CONTAINER);
  } catch {
    // schon weg
  }
}

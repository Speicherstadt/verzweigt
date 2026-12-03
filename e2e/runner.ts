import { execFileSync } from "node:child_process";
import { CONTAINER, type Forgejo } from "./forgejo.ts";

/**
 * Ein Forgejo-Runner für die E2E-Tests von Actions, als Container neben Forgejo (e2e/forgejo.ts). Er teilt das Netz
 * des Forgejo-Containers (--network container:…) und erreicht Forgejo so unter localhost:3000, ohne eigenes Netz.
 * Das Label `e2e` führt Jobs mit dem Executor `host` direkt im Runner-Container aus: kein Docker im Runner, die
 * Workflows der Testdaten brauchen nur die Shell. Registriert wird je Start ein neuer Runner über die API
 * (RegisterRunner in routers/api/v1/shared/runners.go), nur für das Repo der Testdaten.
 */

export const RUNNER_CONTAINER = "verzweigt-e2e-runner";

/**
 * Runner 13 passt zu Forgejo 17 (Forgejo baut auf code.forgejo.org/forgejo/runner/v13, go.mod). Das Image liegt auf
 * data.forgejo.org, dem Registry-Spiegel, auf den auch code.forgejo.org verweist.
 */
export const RUNNER_IMAGE = "data.forgejo.org/forgejo/runner:13.2.2";

/** Label der Workflows in den Testdaten (runs-on) */
export const RUNNER_LABEL = "e2e";

const docker = (...args: string[]) => execFileSync("docker", args, { encoding: "utf8" }).trim();

function inspect(format: string, name: string): string {
  try {
    return docker("inspect", "-f", format, name);
  } catch {
    return "";
  }
}

/** Läuft der Runner und hängt am Netz des laufenden Forgejo-Containers (nach einem Neustart von Forgejo nicht mehr) */
function runnerFits(): boolean {
  if (inspect("{{.State.Running}}", RUNNER_CONTAINER) !== "true") return false;
  const forgejoId = inspect("{{.Id}}", CONTAINER);
  return forgejoId !== "" && inspect("{{.HostConfig.NetworkMode}}", RUNNER_CONTAINER) === `container:${forgejoId}`;
}

const config = (uuid: string, token: string) => `log:
  level: warn
runner:
  capacity: 2
  fetch_interval: 1s
  report_interval: 1s
server:
  connections:
    e2e:
      url: http://localhost:3000/
      uuid: ${uuid}
      token: ${token}
      labels:
        - ${RUNNER_LABEL}:host
`;

type Runner = { uuid: string; status: string };

/** Eigener Aufruf statt client aus seed.ts: seed-actions.ts importiert diese Datei, seed.ts jene */
async function request<T>(forgejo: Forgejo, method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${forgejo.url}/api/v1${path}`, {
    method,
    headers: { Authorization: `token ${forgejo.token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  return (await response.json()) as T;
}

/** Startet den Runner für `owner/repo`, falls keiner passt, und wartet, bis Forgejo ihn als verbunden zeigt */
export async function startRunner(forgejo: Forgejo, owner: string, repo: string): Promise<void> {
  if (runnerFits()) return;
  try {
    docker("rm", "-f", RUNNER_CONTAINER);
  } catch {
    // gab es nicht
  }
  const path = `/repos/${owner}/${repo}/actions/runners`;
  const { uuid, token } = await request<{ uuid: string; token: string }>(forgejo, "POST", path, {
    name: `e2e-${Date.now()}`,
  });
  // Die Konfiguration als Variable statt als Datei: kein Bind-Mount, geht auch mit einem entfernten Docker
  docker(
    "run",
    "-d",
    "--name",
    RUNNER_CONTAINER,
    "--network",
    `container:${CONTAINER}`,
    "-e",
    `RUNNER_CONFIG=${config(uuid, token)}`,
    "--entrypoint",
    "sh",
    RUNNER_IMAGE,
    "-c",
    'printf "%s" "$RUNNER_CONFIG" > /tmp/config.yml && exec forgejo-runner daemon -c /tmp/config.yml',
  );
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const runners = await request<Runner[]>(forgejo, "GET", path);
    if (runners.some((runner) => runner.uuid === uuid && runner.status !== "offline")) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Runner did not connect:\n${inspect("{{.State.Status}}", RUNNER_CONTAINER)}`);
}

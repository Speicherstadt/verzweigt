/**
 * Testdaten für Forgejo Actions: das Repo acme/pipelines mit zwei Workflows. `hello.yml` läuft bei jedem Push auf dem
 * Runner der Tests (e2e/runner.ts) und schreibt bekannte Zeilen ins Log, auch mit ANSI-Farbe und HTML. `waiting.yml`
 * verlangt ein Label, das kein Runner hat: Seine Läufe warten, bis jemand sie abbricht. Der erste Push legt Lauf #1
 * an; Tests, die neu starten oder abbrechen, starten eigene Läufe per workflow_dispatch und lassen #1 in Ruhe.
 * Läuft auch auf einem wiederverwendeten Container: Gibt es das Repo, bleibt es, wie es ist.
 */
import type { Forgejo } from "./forgejo.ts";
import { RUNNER_LABEL } from "./runner.ts";
import { type Api, client, SEED } from "./seed.ts";

export const ACTIONS = {
  repo: "pipelines",
  hello: "hello.yml",
  waiting: "waiting.yml",
  /** Titel von Lauf #1: die Nachricht des Commits, der hello.yml anlegt */
  firstRunTitle: "Add the hello workflow",
  job: "greet",
  followUp: "report",
  step: "Say hello",
  line: "Hello from Verzweigt",
  green: "all green",
  html: "<b>not bold</b>",
} as const;

const HELLO = `name: hello
on: [push, workflow_dispatch]
jobs:
  ${ACTIONS.job}:
    runs-on: ${RUNNER_LABEL}
    steps:
      - name: ${ACTIONS.step}
        run: |
          echo "${ACTIONS.line}"
          printf '\\033[32m%s\\033[0m %s\\n' "${ACTIONS.green}" "${ACTIONS.html}"
  ${ACTIONS.followUp}:
    needs: ${ACTIONS.job}
    runs-on: ${RUNNER_LABEL}
    steps:
      - run: echo "done"
`;

const WAITING = `name: waiting
on: [workflow_dispatch]
jobs:
  wait:
    runs-on: no-such-runner
    steps:
      - run: echo "never runs"
`;

const b64 = (text: string) => Buffer.from(text).toString("base64");

async function addFile(api: Api, path: string, content: string, message: string) {
  await api("POST", `/repos/${SEED.org}/${ACTIONS.repo}/contents/${path}`, { content: b64(content), message });
}

export async function seedActions(forgejo: Forgejo): Promise<void> {
  const api = client(forgejo);
  const exists = await api("GET", `/repos/${SEED.org}/${ACTIONS.repo}`).then(
    () => true,
    () => false,
  );
  if (exists) return;
  await api("POST", `/orgs/${SEED.org}/repos`, {
    name: ACTIONS.repo,
    description: "Workflows for the Actions tests",
    auto_init: true,
    readme: "Default",
  });
  await api("PUT", `/repos/${SEED.org}/${ACTIONS.repo}/collaborators/${SEED.user}`, { permission: "write" });
  // waiting.yml läuft nur per workflow_dispatch; erst der Push von hello.yml ergibt Lauf #1
  await addFile(api, `.forgejo/workflows/${ACTIONS.waiting}`, WAITING, "Add the waiting workflow");
  await addFile(api, `.forgejo/workflows/${ACTIONS.hello}`, HELLO, ACTIONS.firstRunTitle);
}

/** Startet einen Workflow per workflow_dispatch (DispatchWorkflow in routers/api/v1/repo/action.go); gibt die Nummer */
export async function dispatch(api: Api, workflow: string): Promise<number> {
  const run = await api<{ run_number: number }>(
    "POST",
    `/repos/${SEED.org}/${ACTIONS.repo}/actions/workflows/${workflow}/dispatches`,
    { ref: "main", return_run_info: true },
  );
  return run.run_number;
}

/**
 * Testdaten für Forgejo Actions: das Repo acme/pipelines mit drei Workflows. `hello.yml` läuft bei jedem Push auf dem
 * Runner der Tests (e2e/runner.ts) und schreibt bekannte Zeilen ins Log, auch mit ANSI-Farbe und HTML. `waiting.yml`
 * verlangt ein Label, das kein Runner hat: Seine Läufe warten, bis jemand sie abbricht. `gated.yml` prüft jeden neuen
 * Pull Request und wird erst grün, wenn er das Label `go` trägt: So läuft die Prüfung sicher noch, während ein Test
 * den Auto-Merge plant. Der erste Push von hello.yml legt Lauf #1 an; Tests, die neu starten oder abbrechen, starten
 * eigene Läufe per workflow_dispatch und lassen #1 in Ruhe. Läuft auch auf einem wiederverwendeten Container: Gibt es
 * das Repo, kommt nur hinzu, was fehlt.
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
  gated: "gated.yml",
  /** Kontexte der Prüfung von gated.yml für den Branch-Schutz („Lauf / Job (Ereignis)“, services/actions/commit_status.go) */
  gatedContexts: "gated / *",
  gateLabel: "go",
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

/**
 * Wartet höchstens vier Minuten auf das Label und gibt den Runner danach frei, auch wenn ein Test vorher abbricht.
 * Der Runner teilt das Netz mit Forgejo (e2e/runner.ts); das Repo ist öffentlich, die Labels liest jeder. Eine
 * Funktion, weil SEED aus seed.ts kommt, das diese Datei importiert.
 */
const gated = () => `name: gated
on: [pull_request]
jobs:
  gate:
    runs-on: ${RUNNER_LABEL}
    timeout-minutes: 5
    steps:
      - name: Wait for the ${ACTIONS.gateLabel} label
        run: |
          for i in $(seq 1 240); do
            if wget -qO- "http://localhost:3000/api/v1/repos/${SEED.org}/${ACTIONS.repo}/issues/\${{ github.event.pull_request.number }}/labels" | grep -q '"name":"${ACTIONS.gateLabel}"'; then exit 0; fi
            sleep 1
          done
          exit 1
`;

const b64 = (text: string) => Buffer.from(text).toString("base64");

async function addFile(api: Api, path: string, content: string, message: string) {
  await api("POST", `/repos/${SEED.org}/${ACTIONS.repo}/contents/${path}`, { content: b64(content), message });
}

/** gated.yml und das Label `go`, falls sie fehlen (auch in einem Repo von vor gated.yml) */
async function ensureGate(api: Api) {
  const repo = `/repos/${SEED.org}/${ACTIONS.repo}`;
  const workflow = `.forgejo/workflows/${ACTIONS.gated}`;
  const hasWorkflow = await api("GET", `${repo}/contents/${workflow}`).then(
    () => true,
    () => false,
  );
  if (!hasWorkflow) await addFile(api, workflow, gated(), "Add the gated workflow");
  const labels = await api<{ name: string }[]>("GET", `${repo}/labels?limit=50`);
  if (!labels.some((label) => label.name === ACTIONS.gateLabel))
    await api("POST", `${repo}/labels`, { name: ACTIONS.gateLabel, color: "#22c55e" });
}

export async function seedActions(forgejo: Forgejo): Promise<void> {
  const api = client(forgejo);
  const exists = await api("GET", `/repos/${SEED.org}/${ACTIONS.repo}`).then(
    () => true,
    () => false,
  );
  if (exists) {
    await ensureGate(api);
    return;
  }
  await api("POST", `/orgs/${SEED.org}/repos`, {
    name: ACTIONS.repo,
    description: "Workflows for the Actions tests",
    auto_init: true,
    readme: "Default",
  });
  await api("PUT", `/repos/${SEED.org}/${ACTIONS.repo}/collaborators/${SEED.user}`, { permission: "write" });
  // waiting.yml und gated.yml laufen nicht bei einem Push; erst der Push von hello.yml ergibt Lauf #1
  await addFile(api, `.forgejo/workflows/${ACTIONS.waiting}`, WAITING, "Add the waiting workflow");
  await ensureGate(api);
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

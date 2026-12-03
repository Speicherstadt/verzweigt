import {
  type ActionArtifact,
  DISPATCH_INPUT_TYPES,
  type DispatchInput,
  type DispatchInputType,
  type DispatchWorkflow,
} from "../lib/action-types.ts";
import { toTime } from "./actions.ts";
import type { components } from "./forgejo/schema.gen.ts";

/**
 * Workflows von Hand starten und Artefakte: Eingaben aus der Workflow-Datei lesen, Antworten von Forgejo zuordnen.
 * Die API nennt die Workflows mit `workflow_dispatch` nicht; Forgejo liest sie im UI selbst aus der Datei
 * (WorkflowDispatchConfig im Runner, act/model/workflow.go, aufgerufen in routers/web/repo/actions/actions.go).
 */

type S = components["schemas"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Skalare als Text wie yaml.v3 in ein string-Feld: `default: true` wird „true“, `default: 3` wird „3“ */
const text = (value: unknown): string =>
  typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : "";

const inputType = (value: unknown): DispatchInputType =>
  DISPATCH_INPUT_TYPES.includes(value as DispatchInputType) ? (value as DispatchInputType) : "string";

function toInput(key: string, raw: unknown): DispatchInput {
  const input = isRecord(raw) ? raw : {};
  const type = inputType(input.type);
  return {
    key,
    description: text(input.description),
    required: input.required === true,
    default: text(input.default),
    type,
    options: type === "choice" && Array.isArray(input.options) ? input.options.map(text) : [],
  };
}

/**
 * Die Eingaben, wenn der Workflow `workflow_dispatch` kennt, sonst null. `on` darf wie im Runner ein Ereignis, eine
 * Liste oder eine Abbildung sein; nur in der Abbildung gibt es Eingaben. Reihenfolge wie in der Datei (Forgejo
 * sortiert sie im UI nach dem Schlüssel, weil Go-Maps keine Reihenfolge kennen).
 */
export function dispatchInputs(workflow: unknown): DispatchInput[] | null {
  if (!isRecord(workflow)) return null;
  const on = workflow.on;
  if (on === "workflow_dispatch") return [];
  if (Array.isArray(on)) return on.includes("workflow_dispatch") ? [] : null;
  if (!isRecord(on) || !("workflow_dispatch" in on)) return null;
  const config = on.workflow_dispatch;
  const inputs = isRecord(config) && isRecord(config.inputs) ? config.inputs : {};
  return Object.entries(inputs).map(([key, raw]) => toInput(key, raw));
}

/** Liest eine Workflow-Datei; ungültiges YAML ergibt null wie ein Workflow ohne workflow_dispatch */
export function parseDispatchWorkflow(file: string, source: string): DispatchWorkflow | null {
  let workflow: unknown;
  try {
    workflow = Bun.YAML.parse(source);
  } catch {
    return null;
  }
  const inputs = dispatchInputs(workflow);
  if (!inputs) return null;
  return { file, name: isRecord(workflow) ? text(workflow.name) : "", inputs };
}

/** Warum der Start nicht ging; die Oberfläche zeigt dazu einen eigenen Text */
export type DispatchFailure = "invalid" | "not_found" | "forbidden" | "unknown";

/**
 * DispatchWorkflow in routers/api/v1/repo/action.go: 400, wenn es den Ref nicht gibt oder eine Pflichteingabe fehlt,
 * 404, wenn der Ref die Datei nicht hat; Schreibrecht auf Actions verlangt routers/api/v1/api.go.
 */
export function dispatchFailure(status: number): DispatchFailure {
  if (status === 400 || status === 422) return "invalid";
  if (status === 404) return "not_found";
  if (status === 401 || status === 403) return "forbidden";
  return "unknown";
}

export const toArtifact = (artifact: S["ActionArtifact"]): ActionArtifact => ({
  id: artifact.id ?? 0,
  name: artifact.name ?? "",
  size: artifact.size_in_bytes ?? 0,
  expired: artifact.expired ?? false,
  expiresAt: toTime(artifact.expires_at),
});

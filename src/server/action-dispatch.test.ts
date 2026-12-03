import { describe, expect, it } from "vitest";
import { dispatchFailure, dispatchInputs, parseDispatchWorkflow, toArtifact } from "./action-dispatch.ts";

describe("dispatchInputs", () => {
  it("knows workflow_dispatch as a single event, in a list and in a map", () => {
    expect(dispatchInputs({ on: "workflow_dispatch" })).toEqual([]);
    expect(dispatchInputs({ on: ["push", "workflow_dispatch"] })).toEqual([]);
    expect(dispatchInputs({ on: { push: null, workflow_dispatch: null } })).toEqual([]);
  });

  it("is null without workflow_dispatch", () => {
    expect(dispatchInputs({ on: "push" })).toBeNull();
    expect(dispatchInputs({ on: ["push"] })).toBeNull();
    expect(dispatchInputs({ on: { push: { branches: ["main"] } } })).toBeNull();
    expect(dispatchInputs({ jobs: {} })).toBeNull();
    expect(dispatchInputs("on: workflow_dispatch")).toBeNull();
  });

  it("reads inputs in file order, scalars as text and unknown types as text", () => {
    const inputs = dispatchInputs({
      on: {
        workflow_dispatch: {
          inputs: {
            target: { description: "Where to", required: true, type: "choice", options: ["staging", "prod"] },
            dry: { type: "boolean", default: true },
            count: { type: "number", default: 3 },
            env: { type: "environment" },
            plain: null,
          },
        },
      },
    });
    expect(inputs).toEqual([
      {
        key: "target",
        description: "Where to",
        required: true,
        default: "",
        type: "choice",
        options: ["staging", "prod"],
      },
      { key: "dry", description: "", required: false, default: "true", type: "boolean", options: [] },
      { key: "count", description: "", required: false, default: "3", type: "number", options: [] },
      { key: "env", description: "", required: false, default: "", type: "string", options: [] },
      { key: "plain", description: "", required: false, default: "", type: "string", options: [] },
    ]);
  });
});

describe("parseDispatchWorkflow", () => {
  it("parses YAML with the name of the workflow", () => {
    const source = "name: Deploy\non:\n  workflow_dispatch:\n    inputs:\n      tag:\n        default: v1\njobs: {}\n";
    expect(parseDispatchWorkflow("deploy.yml", source)).toEqual({
      file: "deploy.yml",
      name: "Deploy",
      inputs: [{ key: "tag", description: "", required: false, default: "v1", type: "string", options: [] }],
    });
  });

  it("keeps `on` a key, not a boolean, and skips other workflows and broken YAML", () => {
    expect(parseDispatchWorkflow("a.yml", "on: [workflow_dispatch]\n")).toEqual({
      file: "a.yml",
      name: "",
      inputs: [],
    });
    expect(parseDispatchWorkflow("b.yml", "on: push\n")).toBeNull();
    expect(parseDispatchWorkflow("c.yml", "on: [\n")).toBeNull();
  });
});

describe("dispatchFailure", () => {
  it("maps the status of DispatchWorkflow", () => {
    expect(dispatchFailure(400)).toBe("invalid");
    expect(dispatchFailure(404)).toBe("not_found");
    expect(dispatchFailure(403)).toBe("forbidden");
    expect(dispatchFailure(500)).toBe("unknown");
  });
});

describe("toArtifact", () => {
  it("maps an artifact from the API", () => {
    expect(
      toArtifact({ id: 4, name: "report", size_in_bytes: 1234, expired: true, expires_at: "2026-12-04T10:00:00Z" }),
    ).toEqual({ id: 4, name: "report", size: 1234, expired: true, expiresAt: "2026-12-04T10:00:00Z" });
    expect(toArtifact({ expires_at: "0001-01-01T00:00:00Z" })).toEqual({
      id: 0,
      name: "",
      size: 0,
      expired: false,
      expiresAt: "",
    });
  });
});

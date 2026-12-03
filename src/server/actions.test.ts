import { describe, expect, it } from "vitest";
import { rangeStart } from "./action-calls.ts";
import { actionFailure, toJob, toRun, toStatus, toTime, workflowFiles } from "./actions.ts";

describe("toRun", () => {
  it("maps a run from the API", () => {
    expect(
      toRun({
        id: 9,
        index_in_repo: 3,
        title: "Add workflow",
        workflow_id: "hello.yml",
        event: "push",
        prettyref: "main",
        is_ref_deleted: false,
        commit_sha: "63f802f37e4fac12d5c56c39f9f7ac581b7d7f58",
        trigger_user: { login: "alice", login_name: "", avatar_url: "http://forgejo/avatars/1" },
        status: "success",
        created: "2026-12-03T06:15:51Z",
        started: "2026-12-03T06:15:52Z",
        stopped: "2026-12-03T06:15:54Z",
        duration: 2_000_000_000,
      }),
    ).toEqual({
      id: 9,
      number: 3,
      title: "Add workflow",
      workflow: "hello.yml",
      event: "push",
      ref: "main",
      refDeleted: false,
      sha: "63f802f37e4fac12d5c56c39f9f7ac581b7d7f58",
      actor: { login: "alice", avatar: "http://forgejo/avatars/1" },
      status: "success",
      createdAt: "2026-12-03T06:15:51Z",
      startedAt: "2026-12-03T06:15:52Z",
      stoppedAt: "2026-12-03T06:15:54Z",
      durationMs: 2000,
    });
  });

  it("takes the trigger event when Forgejo leaves the event empty (workflow_dispatch)", () => {
    expect(toRun({ event: "", trigger_event: "workflow_dispatch" }).event).toBe("workflow_dispatch");
  });

  it("treats Go's zero time and a missing trigger user as absent", () => {
    const run = toRun({ status: "waiting", started: "0001-01-01T00:00:00Z", duration: 0 });
    expect(run.startedAt).toBe("");
    expect(run.actor).toBeNull();
    expect(run.durationMs).toBe(0);
  });
});

describe("toStatus and toTime", () => {
  it("falls back to unknown", () => {
    expect(toStatus("running")).toBe("running");
    expect(toStatus("in_progress")).toBe("unknown");
    expect(toStatus(undefined)).toBe("unknown");
  });

  it("drops zero times", () => {
    expect(toTime("0001-01-01T00:00:00Z")).toBe("");
    expect(toTime(undefined)).toBe("");
    expect(toTime("2026-12-03T06:15:52Z")).toBe("2026-12-03T06:15:52Z");
  });
});

describe("toJob", () => {
  const steps = [
    {
      number: 0,
      name: "Set up job",
      status: "success",
      started: "2026-12-03T06:15:52Z",
      stopped: "2026-12-03T06:15:53Z",
    },
    {
      number: 1,
      name: "Say hello",
      status: "success",
      started: "2026-12-03T06:15:53Z",
      stopped: "2026-12-03T06:15:58Z",
    },
  ];

  it("takes start and end from the steps", () => {
    const job = toJob({ id: 1, name: "greet", status: "success", attempt: 1, needs: null as never, steps });
    expect(job).toMatchObject({
      id: 1,
      name: "greet",
      needs: [],
      startedAt: "2026-12-03T06:15:52Z",
      stoppedAt: "2026-12-03T06:15:58Z",
    });
    expect(job.steps.map((step) => step.name)).toEqual(["Set up job", "Say hello"]);
  });

  it("has no end while it runs and no times without steps", () => {
    expect(toJob({ status: "running", steps }).stoppedAt).toBe("");
    expect(toJob({ status: "waiting" })).toMatchObject({ steps: [], startedAt: "", stoppedAt: "" });
  });
});

describe("actionFailure", () => {
  it("maps Forgejo's answers to reasons", () => {
    expect(actionFailure(400)).toBe("not_done");
    expect(actionFailure(403)).toBe("forbidden");
    expect(actionFailure(401)).toBe("forbidden");
    expect(actionFailure(404)).toBe("not_found");
    expect(actionFailure(500)).toBe("unknown");
  });
});

describe("workflowFiles", () => {
  it("keeps YAML files, sorted, like Forgejo's ListWorkflows", () => {
    expect(
      workflowFiles([
        { name: "test.yaml", type: "file" },
        { name: "build.yml", type: "file" },
        { name: "README.md", type: "file" },
        { name: "nested.yml", type: "dir" },
        { name: "UPPER.YML", type: "file" },
      ]),
    ).toEqual(["build.yml", "test.yaml"]);
  });
});

describe("rangeStart", () => {
  it("reads the start of a Content-Range", () => {
    expect(rangeStart("bytes 100-199/200")).toBe(100);
    expect(rangeStart("bytes 0-99/100")).toBe(0);
    expect(rangeStart(null)).toBe(0);
  });
});

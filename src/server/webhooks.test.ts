import { describe, expect, it } from "vitest";
import type { WebhookInput } from "../lib/webhooks.ts";
import { hooksBase, realTime, toCreateHookOption, toEditHookOption, toPushMirror, toWebhook } from "./webhooks.ts";

const input: WebhookInput = {
  url: "https://ci.example.org/hook",
  contentType: "json",
  mode: "choose",
  events: ["push", "issues"],
  branchFilter: "main",
  active: true,
};

describe("toWebhook", () => {
  it("reads events, content type and the address", () => {
    expect(
      toWebhook({
        id: 3,
        type: "forgejo",
        url: "https://x.example/h",
        content_type: "form",
        events: ["push", "pull_request_review_approved"],
        active: true,
      }),
    ).toMatchObject({ id: 3, contentType: "form", events: ["push", "pull_request_review"], branchFilter: "" });
  });

  // Antwort von GET …/hooks für einen Hook, der im Forgejo-UI mit „Alle Ereignisse“ angelegt wurde (SendEverything,
  // gegen Forgejo 17.0.2 abgefragt): EventsArray in models/webhook/webhook.go nennt dann jedes Ereignis
  const everything = [
    ...["create", "delete", "fork", "push", "issues", "issue_assign", "issue_label", "issue_milestone"],
    ...["issue_comment", "pull_request", "pull_request_assign", "pull_request_label", "pull_request_milestone"],
    ...["pull_request_comment", "pull_request_review_approved", "pull_request_review_rejected"],
    ...["pull_request_review_comment", "pull_request_sync", "wiki", "repository", "release", "package"],
    ...["pull_request_review_request", "action_run_failure", "action_run_success"],
    ...["blocked", "cancelled", "failure", "running", "skipped", "success", "waiting"].flatMap((state) => [
      `workflow_run_${state}`,
      `workflow_job_${state}`,
    ]),
  ];

  it("leaves a hook for all events to Forgejo, editHook would drop its package and workflow events", () => {
    const hook = { id: 3, type: "forgejo", url: "https://x.example/h", content_type: "json", active: true };
    expect(toWebhook({ ...hook, events: everything }).editable).toBe(false);
    expect(toWebhook({ ...hook, events: ["push", "package", "workflow_run_failure"] }).editable).toBe(true);
    expect(toWebhook({ ...hook, events: ["push"] }).editable).toBe(true);
    expect(toWebhook({ ...hook, type: "slack", events: ["push"] }).editable).toBe(false);
  });
});

describe("toCreateHookOption", () => {
  it("puts address, format and secret into config", () => {
    expect(toCreateHookOption("forgejo", input, "s3cret")).toEqual({
      type: "forgejo",
      config: { url: input.url, content_type: "json", secret: "s3cret" },
      events: ["push", "issues_only"],
      branch_filter: "main",
      active: true,
    });
  });

  it("leaves out an empty secret", () => {
    expect(toCreateHookOption("gitea", input, "").config).toEqual({ url: input.url, content_type: "json" });
  });
});

describe("toEditHookOption", () => {
  it("keeps the existing authorization header", () => {
    expect(toEditHookOption({ ...input, mode: "push" }, "Bearer abc")).toMatchObject({
      events: ["push"],
      authorization_header: "Bearer abc",
    });
  });
});

describe("toPushMirror", () => {
  it("treats a zero time as never", () => {
    expect(toPushMirror({ remote_name: "remote_mirror_x", last_update: "1970-01-01T00:00:00Z" }).lastUpdate).toBe("");
    expect(realTime("2026-12-01T10:00:00Z")).toBe("2026-12-01T10:00:00Z");
    expect(realTime(undefined)).toBe("");
  });
});

describe("hooksBase", () => {
  it("builds the path for a repo and an organisation", () => {
    expect(hooksBase({ kind: "repo", owner: "acme", repo: "show case" })).toBe("/repos/acme/show%20case/hooks");
    expect(hooksBase({ kind: "org", org: "acme" })).toBe("/orgs/acme/hooks");
  });
});

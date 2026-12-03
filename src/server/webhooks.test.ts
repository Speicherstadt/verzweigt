import { describe, expect, it } from "vitest";
import type { WebhookInput } from "../lib/webhooks.ts";
import { realTime, toCreateHookOption, toEditHookOption, toPushMirror, toWebhook } from "./webhooks.ts";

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

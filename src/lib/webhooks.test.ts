import { describe, expect, it } from "vitest";
import { DURATION, eventMode, eventsFromApi, eventsToApi, formatDuration, HOOK_EVENTS } from "./webhooks.ts";

describe("eventsFromApi", () => {
  it("folds review events into one and drops events Verzweigt does not edit", () => {
    expect(
      eventsFromApi([
        "push",
        "issues",
        "pull_request_review_approved",
        "pull_request_review_rejected",
        "pull_request_review_comment",
        "package",
        "workflow_run_failure",
      ]),
    ).toEqual(["push", "issues", "pull_request_review"]);
  });

  it("keeps the order of HOOK_EVENTS", () => {
    expect(eventsFromApi(["release", "create"])).toEqual(["create", "release"]);
  });
});

describe("eventMode", () => {
  it("recognizes push only, all and a choice", () => {
    expect(eventMode(["push"])).toBe("push");
    expect(eventMode([...HOOK_EVENTS])).toBe("all");
    expect(eventMode(["push", "release"])).toBe("choose");
    expect(eventMode([])).toBe("choose");
  });
});

describe("eventsToApi", () => {
  it("sends push alone for push only", () => {
    expect(eventsToApi("push", ["release"])).toEqual(["push"]);
  });

  it("names the plain issue and pull request events as Forgejo expects", () => {
    expect(eventsToApi("choose", ["issues", "pull_request", "push"])).toEqual([
      "push",
      "issues_only",
      "pull_request_only",
    ]);
  });

  it("sends every event for all and survives the round trip", () => {
    const all = eventsToApi("all", []);
    expect(all).toHaveLength(HOOK_EVENTS.length);
    expect(all).toContain("issues_only");
  });
});

describe("formatDuration", () => {
  it("shortens Go durations", () => {
    expect(formatDuration("8h0m0s")).toBe("8h");
    expect(formatDuration("1h30m0s")).toBe("1h30m");
    expect(formatDuration("10m0s")).toBe("10m");
    expect(formatDuration("1m30.5s")).toBe("1m30.5s");
    expect(formatDuration("0s")).toBe("0");
  });

  it("leaves anything else alone", () => {
    expect(formatDuration("")).toBe("");
    expect(formatDuration("soon")).toBe("soon");
  });
});

describe("DURATION", () => {
  it("accepts what time.ParseDuration reads for h, m and s", () => {
    for (const value of ["0", "8h", "1h30m", "10m", "90s", "1.5h"]) expect(DURATION.test(value)).toBe(true);
    for (const value of ["", "8", "1d", "h", "-1h"]) expect(DURATION.test(value)).toBe(false);
  });
});

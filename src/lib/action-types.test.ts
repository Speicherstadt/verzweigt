import { describe, expect, it } from "vitest";
import { isDone, selectJob } from "./action-types.ts";

describe("selectJob", () => {
  const jobs = [{ status: "success" as const }, { status: "running" as const }, { status: "failure" as const }];

  it("takes the job from the URL when it exists", () => {
    expect(selectJob(jobs, 0)).toBe(0);
    expect(selectJob(jobs, 1)).toBe(1);
  });

  it("falls back to the first failed, then the first running, then the first job", () => {
    expect(selectJob(jobs, undefined)).toBe(2);
    expect(selectJob(jobs, 7)).toBe(2);
    expect(selectJob(jobs.slice(0, 2), undefined)).toBe(1);
    expect(selectJob([{ status: "success" }], -1)).toBe(0);
    expect(selectJob([], undefined)).toBe(0);
  });
});

describe("isDone", () => {
  it("knows the final states", () => {
    expect(isDone("success")).toBe(true);
    expect(isDone("skipped")).toBe(true);
    expect(isDone("running")).toBe(false);
    expect(isDone("waiting")).toBe(false);
  });
});

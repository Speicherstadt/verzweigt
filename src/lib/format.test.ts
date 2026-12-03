import { describe, expect, it } from "vitest";
import {
  commitBody,
  commitTitle,
  dayKey,
  elapsedMs,
  formatBytes,
  formatCount,
  formatDate,
  formatDuration,
  formatRelative,
  initials,
  shortSha,
} from "./format.ts";

describe("formatBytes", () => {
  it("uses the largest fitting unit", () => {
    expect(formatBytes(0, "en")).toBe("0 B");
    expect(formatBytes(1023, "en")).toBe("1,023 B");
    expect(formatBytes(1536, "en")).toBe("1.5 KB");
    expect(formatBytes(1536, "de")).toBe("1,5 KB");
    expect(formatBytes(25 * 1024 * 1024, "en")).toBe("25 MB");
    expect(formatBytes(-1, "en")).toBe("–");
  });
});

describe("formatRelative", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  it("picks the unit by distance", () => {
    expect(formatRelative("2026-12-02T09:00:00Z", now, "en")).toBe("3 hours ago");
    expect(formatRelative("2026-12-02T09:00:00Z", now, "de")).toBe("vor 3 Stunden");
    expect(formatRelative("2026-12-01T12:00:00Z", now, "en")).toBe("yesterday");
    expect(formatRelative("2026-11-01T12:00:00Z", now, "en")).toBe("last month");
    expect(formatRelative("2026-12-02T11:59:50Z", now, "en")).toBe("this minute");
  });
  it("handles missing and invalid dates", () => {
    expect(formatRelative(undefined, now, "en")).toBe("–");
    expect(formatRelative("nope", now, "en")).toBe("–");
  });
});

describe("other formatters", () => {
  it("formats dates, counts and days", () => {
    expect(formatDate("2026-12-02T23:30:00Z", "en")).toBe("Dec 2, 2026");
    expect(formatCount(1200, "en")).toBe("1.2K");
    expect(dayKey("2026-12-02T23:30:00Z")).toBe("2026-12-02");
  });
  it("splits commit messages", () => {
    expect(commitTitle("Fix: a\n\nBody line\n")).toBe("Fix: a");
    expect(commitBody("Fix: a\n\nBody line\n")).toBe("Body line");
    expect(commitBody("Only title")).toBe("");
    expect(shortSha("0123456789abcdef")).toBe("0123456");
  });
  it("builds initials", () => {
    expect(initials("Tristan Teufel")).toBe("TT");
    expect(initials("hollamuffl-coder")).toBe("HC");
    expect(initials("alice")).toBe("AL");
    expect(initials("")).toBe("?");
  });
});

describe("formatDuration", () => {
  it("shows the two largest units", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(999)).toBe("0s");
    expect(formatDuration(45_000)).toBe("45s");
    expect(formatDuration(185_000)).toBe("3m 5s");
    expect(formatDuration(3_725_000)).toBe("1h 2m");
    expect(formatDuration(-1)).toBe("–");
  });
});

describe("elapsedMs", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  it("counts until the end or, while running, until now", () => {
    expect(elapsedMs("2026-12-02T11:59:00Z", "2026-12-02T11:59:30Z", now)).toBe(30_000);
    expect(elapsedMs("2026-12-02T11:59:00Z", "", now)).toBe(60_000);
    expect(elapsedMs("", "", now)).toBe(0);
  });
});

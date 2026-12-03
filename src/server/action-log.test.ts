import { describe, expect, it } from "vitest";
import { applySgr, LOG_MAX_LINES, parseLine, parseLog } from "./action-log.ts";

const ESC = "\x1b";

describe("parseLine", () => {
  it("drops the runner's timestamp", () => {
    expect(parseLine("2026-12-03T06:15:52.7031571Z Hello from Verzweigt").line).toEqual({
      segments: [{ text: "Hello from Verzweigt" }],
    });
  });

  it("maps ANSI colours to theme tokens and keeps HTML as text", () => {
    const { line } = parseLine(`2026-12-03T06:15:52Z ${ESC}[32mgreen${ESC}[0m <b>bold</b>`);
    expect(line.segments).toEqual([{ text: "green", tone: "added" }, { text: " <b>bold</b>" }]);
  });

  it("knows bold, red, yellow and grey and resets them", () => {
    const { line } = parseLine(`${ESC}[1;31merror${ESC}[22m!${ESC}[39m ${ESC}[33mwarn${ESC}[90m dim${ESC}[m end`);
    expect(line.segments).toEqual([
      { text: "error", tone: "deleted", bold: true },
      { text: "!", tone: "deleted" },
      { text: " " },
      { text: "warn", tone: "warning" },
      { text: " dim", tone: "muted" },
      { text: " end" },
    ]);
  });

  it("strips other escape sequences and control characters", () => {
    const { line } = parseLine(`${ESC}]0;title\x07a${ESC}[2Kb\x00c${ESC}(Bd\te`);
    expect(line.segments).toEqual([{ text: "abcd\te" }]);
  });

  it("keeps the last state of a line overwritten with carriage returns", () => {
    expect(parseLine("10%\r50%\r100%\r").line.segments).toEqual([{ text: "100%" }]);
  });

  it("carries the style across lines like a terminal", () => {
    const first = parseLine(`${ESC}[31mstart`);
    expect(parseLine("still red", first.style).line.segments).toEqual([{ text: "still red", tone: "deleted" }]);
  });
});

describe("applySgr", () => {
  it("skips the arguments of 256 and true colours", () => {
    expect(applySgr({ tone: "added" }, "38;5;196")).toEqual({});
    expect(applySgr({}, "38;2;1;2;3;1")).toEqual({ bold: true });
    expect(applySgr({ tone: "added" }, "48;5;32")).toEqual({ tone: "added" });
  });

  it("ignores colours without a token", () => {
    expect(applySgr({ tone: "added" }, "34")).toEqual({});
  });
});

describe("parseLog", () => {
  it("splits lines and drops the trailing newline", () => {
    const log = parseLog("2026-12-03T06:15:52Z one\n2026-12-03T06:15:53Z two\n");
    expect(log.lines.map((line) => line.segments[0]?.text)).toEqual(["one", "two"]);
    expect(log.truncated).toBe(false);
  });

  it("drops the cut first line of a partial log", () => {
    const log = parseLog("ut line\nwhole line\n", true);
    expect(log.lines).toEqual([{ segments: [{ text: "whole line" }] }]);
    expect(log.truncated).toBe(true);
  });

  it("keeps the last lines of a very long log", () => {
    const text = Array.from({ length: LOG_MAX_LINES + 5 }, (_, index) => `line ${index}`).join("\n");
    const log = parseLog(text);
    expect(log.lines).toHaveLength(LOG_MAX_LINES);
    expect(log.lines[0]?.segments[0]?.text).toBe("line 5");
    expect(log.truncated).toBe(true);
  });
});

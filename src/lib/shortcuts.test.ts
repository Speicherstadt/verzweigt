import { describe, expect, it } from "vitest";
import { shortcutFor } from "./shortcuts.ts";

describe("shortcutFor", () => {
  const actions = { j: "next", "?": "help" };
  const key = (value: string, extra: Partial<Parameters<typeof shortcutFor>[0]> = {}) =>
    shortcutFor({ key: value, ctrlKey: false, metaKey: false, altKey: false, ignored: false, ...extra }, actions);

  it("maps a plain key to its action", () => {
    expect(key("j")).toBe("next");
    expect(key("?")).toBe("help");
    expect(key("x")).toBeNull();
  });

  it("leaves fields, dialogs and modified keys alone", () => {
    expect(key("j", { ignored: true })).toBeNull();
    expect(key("j", { metaKey: true })).toBeNull();
    expect(key("j", { ctrlKey: true })).toBeNull();
    expect(key("j", { altKey: true })).toBeNull();
  });

  it("ignores names from the object prototype", () => {
    expect(key("toString")).toBeNull();
  });
});

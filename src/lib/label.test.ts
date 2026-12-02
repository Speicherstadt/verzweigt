import { describe, expect, it } from "vitest";
import { labelColors, luminance } from "./label.ts";

describe("luminance", () => {
  it("rechnet die relative Leuchtdichte nach WCAG", () => {
    expect(luminance("ffffff")).toBeCloseTo(1);
    expect(luminance("#000000")).toBeCloseTo(0);
    expect(luminance("ff0000")).toBeCloseTo(0.2126);
  });

  it("lehnt kaputte Farben ab", () => {
    expect(luminance("fff")).toBeNull();
    expect(luminance("zzzzzz")).toBeNull();
  });
});

describe("labelColors", () => {
  it("nimmt auf hellen Farben schwarze, auf dunklen weiße Schrift", () => {
    expect(labelColors("fbca04")).toEqual({ backgroundColor: "#fbca04", color: "#000000" });
    expect(labelColors("#5319e7")).toEqual({ backgroundColor: "#5319e7", color: "#ffffff" });
  });

  it("gibt ohne gültige Farbe null zurück", () => {
    expect(labelColors("")).toBeNull();
  });
});

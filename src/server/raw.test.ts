import { describe, expect, test } from "vitest";
import { contentDisposition, isForgejoAsset, rawCacheControl, rawContentType } from "./raw.ts";

describe("rawContentType", () => {
  test("Bilder und Medien behalten ihren Typ", () => {
    expect(rawContentType("logo.PNG", true)).toBe("image/png");
    expect(rawContentType("a/b.svg", false)).toBe("image/svg+xml");
  });
  test("HTML und Skripte gehen als Text hinaus", () => {
    expect(rawContentType("index.html", false)).toBe("text/plain; charset=utf-8");
    expect(rawContentType("app.js", false)).toBe("text/plain; charset=utf-8");
  });
  test("Unbekannte Binärdateien als Bytes", () => {
    expect(rawContentType("data.bin", true)).toBe("application/octet-stream");
  });
});

describe("contentDisposition", () => {
  test("Download mit Dateinamen", () => {
    expect(contentDisposition("data/archive.bin", true)).toBe(
      `attachment; filename="archive.bin"; filename*=UTF-8''archive.bin`,
    );
  });
  test("Umlaute und Anführungszeichen", () => {
    expect(contentDisposition('Grüße "x".txt', false)).toBe(
      `inline; filename="Gr__e _x_.txt"; filename*=UTF-8''Gr%C3%BC%C3%9Fe%20%22x%22.txt`,
    );
  });
});

describe("isForgejoAsset", () => {
  test("nur dieselbe Instanz", () => {
    expect(isForgejoAsset("https://codeberg.org/avatars/abc", "https://codeberg.org")).toBe(true);
    expect(isForgejoAsset("https://evil.example/avatars/abc", "https://codeberg.org")).toBe(false);
    expect(isForgejoAsset("https://codeberg.org.evil.example/a", "https://codeberg.org")).toBe(false);
    expect(isForgejoAsset("not a url", "https://codeberg.org")).toBe(false);
  });
  test("Instanz unter einem Unterpfad", () => {
    expect(isForgejoAsset("https://example.org/git/avatars/1", "https://example.org/git")).toBe(true);
    expect(isForgejoAsset("https://example.org/other/avatars/1", "https://example.org/git")).toBe(false);
  });
});

describe("rawCacheControl", () => {
  test("anonym darf jeder Cache die Datei behalten", () => {
    expect(rawCacheControl(false, false)).toBe("public, max-age=60");
    expect(rawCacheControl(true, false)).toBe("public, max-age=31536000, immutable");
  });

  test("angemeldet nur der Browser, weil die Datei privat sein kann", () => {
    expect(rawCacheControl(false, true)).toBe("private, max-age=60");
    expect(rawCacheControl(true, true)).toBe("private, max-age=31536000, immutable");
  });
});
